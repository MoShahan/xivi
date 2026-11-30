import { assertNotBlocked, assertVisibleUser, excludeHiddenAuthors, hiddenUserIdsForRequest } from "../lib/blocks.js"
import { assertFeatureEnabled } from "../lib/features.js"
import { uploadImageBuffer } from "../lib/imagekit.js"
import { newlyMentionedUserIds, resolveMentions } from "../lib/mentions.js"
import { applyHideComment, applyHidePost, excludeHiddenPosts } from "../lib/moderation.js"
import { createNotification } from "../lib/notifications.js"
import { createdAtFilter, pageFromDocs, parseCursorPagination } from "../lib/pagination.js"
import { COMMENTS_PER_POST_MAX, graphemeLength, POST_DESCRIPTION_MAX } from "../lib/postLimits.js"
import { likesMapKeys, parseLikersPagination, resolveLikersPage, withAuthors } from "../lib/posts.js"
import { audienceAllows, canViewAs, normalizePrivacy, privacyForbidden } from "../lib/privacy.js"
import Post from "../models/Post.js"
import User from "../models/User.js"

/** Member-facing: treat admin-hidden posts as missing (admins may still view). */
function assertPostVisible(post, req) {
  if (!post) {
    const err = new Error("Post not found")
    err.status = 404
    err.expose = true
    throw err
  }
  if (post.isHiddenByAdmin && req?.user?.role !== "admin") {
    const err = new Error("Post not found")
    err.status = 404
    err.expose = true
    throw err
  }
  return post
}

function notifyMentions({ recipientIds, actorId, postId, commentId = null }) {
  for (const recipientId of recipientIds || []) {
    void createNotification({
      recipientId,
      actorId,
      type: "mention",
      postId,
      commentId,
    })
  }
}

async function presentPosts(req, posts, options = {}) {
  const formatted = await withAuthors(posts, {
    hideUserIds: await hiddenUserIdsForRequest(req),
    includeHiddenComments: Boolean(options.includeHiddenComments),
  })

  const viewerId = req.user?.id
  if (!viewerId || formatted.length === 0) {
    return formatted.map(p => ({ ...p, canComment: true }))
  }

  const authorIds = [...new Set(formatted.map(p => String(p.userId)).filter(Boolean))]
  const [me, authors] = await Promise.all([
    User.findById(viewerId).select("following").lean(),
    User.find({ _id: { $in: authorIds } })
      .select("_id privacy")
      .lean(),
  ])
  const followingSet = new Set((me?.following || []).map(id => String(id)))
  const privacyByAuthor = Object.fromEntries(
    authors.map(a => [String(a._id), normalizePrivacy(a.privacy)])
  )

  return formatted.map(post => {
    const authorId = String(post.userId)
    const privacy = privacyByAuthor[authorId] || normalizePrivacy(null)
    const canComment = audienceAllows(privacy.whoCanComment, {
      isSelf: authorId === String(viewerId),
      viewerFollowsOwner: followingSet.has(authorId),
    })
    return { ...post, canComment }
  })
}

export const createPost = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    await assertFeatureEnabled(req, "postsCreate")

    const description = typeof req.body.description === "string" ? req.body.description.trim() : ""

    if (!description && !req.file?.buffer) {
      return res.status(400).json({ error: "Post must include text or an image" })
    }
    if (graphemeLength(description) > POST_DESCRIPTION_MAX) {
      return res.status(400).json({ error: `Post text must be ${POST_DESCRIPTION_MAX} characters or fewer` })
    }

    let url = ""
    if (req.file?.buffer) {
      await assertFeatureEnabled(req, "postsImages")
      const uploaded = await uploadImageBuffer(req.file.buffer, req.file.originalname, "/xivi/posts")
      url = uploaded.url || ""
    }

    const mentions = await resolveMentions({
      text: description,
      mentionedUserIds: req.body.mentionedUserIds,
      actorId: userId,
    })

    const newPost = new Post({ description, userId, url, likes: {}, comments: [], mentions })
    await newPost.save()

    notifyMentions({
      recipientIds: newlyMentionedUserIds([], mentions),
      actorId: userId,
      postId: String(newPost._id),
    })

    const [formatted] = await presentPosts(req, [newPost])
    res.status(201).json({ post: formatted })
  } catch (e) {
    if (e.status && e.expose) {
      return res.status(e.status).json({
        error: e.message,
        ...(e.code ? { code: e.code } : {}),
      })
    }
    if (e.message?.includes("IMAGEKIT_PRIVATE_KEY")) {
      return res.status(503).json({ error: "Image upload is not configured" })
    }
    next(e)
  }
}

/**
 * Home feed. Query `scope`:
 * - `all` (default): every post, newest first
 * - `friends` (alias for personal network): me ∪ accepted friends ∪ users I follow
 */
export const getFeed = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const scopeRaw = typeof req.query.scope === "string" ? req.query.scope.trim().toLowerCase() : "all"
    const scope = scopeRaw === "friends" || scopeRaw === "following" || scopeRaw === "network" ? "friends" : "all"

    const { limit, cursorDate, sinceDate } = parseCursorPagination(req.query)
    const filter = excludeHiddenPosts(createdAtFilter({ sinceDate, cursorDate }))

    const hidden = await hiddenUserIdsForRequest(req)

    if (scope === "friends") {
      const me = await User.findById(userId).select("friends following")
      if (!me) {
        return res.status(401).json({ error: "Unauthenticated" })
      }
      const hideSet = new Set(hidden)
      const authorIds = [
        ...new Set([
          String(userId),
          ...(me.friends || []).map(id => String(id)),
          ...(me.following || []).map(id => String(id)),
        ]),
      ].filter(id => id === String(userId) || !hideSet.has(id))
      filter.userId = { $in: authorIds }
    } else {
      excludeHiddenAuthors(filter, hidden)
    }

    const docs = await Post.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
    const { pageDocs, nextCursor, hasMore } = pageFromDocs(docs, limit)
    res.status(200).json({
      posts: await withAuthors(pageDocs, { hideUserIds: hidden }),
      nextCursor,
      hasMore,
      scope,
    })
  } catch (e) {
    next(e)
  }
}

export const getPost = async (req, res, next) => {
  try {
    const { postId } = req.params
    const post = await Post.findById(postId)
    try {
      assertPostVisible(post, req)
    } catch (err) {
      if (err.status === 404) return res.status(404).json({ error: err.message })
      throw err
    }
    await assertVisibleUser(req, post.userId, "Post not found")
    const [formatted] = await presentPosts(req, [post], {
      includeHiddenComments: req.user?.role === "admin",
    })
    res.status(200).json(formatted)
  } catch (e) {
    next(e)
  }
}

export const getUserPosts = async (req, res, next) => {
  try {
    const { userId } = req.params
    await assertVisibleUser(req, userId)
    const { limit, cursorDate, sinceDate } = parseCursorPagination(req.query)
    const filter = excludeHiddenPosts({ userId, ...createdAtFilter({ sinceDate, cursorDate }) })
    const docs = await Post.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
    const { pageDocs, nextCursor, hasMore } = pageFromDocs(docs, limit)
    res.status(200).json({
      posts: await presentPosts(req, pageDocs),
      nextCursor,
      hasMore,
    })
  } catch (e) {
    next(e)
  }
}

export const likePost = async (req, res, next) => {
  try {
    const { postId } = req.params
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    await assertFeatureEnabled(req, "likesPosts")

    const post = await Post.findById(postId)
    try {
      assertPostVisible(post, req)
    } catch (err) {
      if (err.status === 404) return res.status(404).json({ error: err.message })
      throw err
    }

    await assertNotBlocked(userId, post.userId)

    const likeKey = `likes.${userId}`
    const isLiked = Boolean(post.likes?.get?.(userId))
    let message = ""
    let updatedPost
    if (isLiked) {
      updatedPost = await Post.findByIdAndUpdate(postId, { $unset: { [likeKey]: "" } }, { new: true })
      message = "your like has been removed"
    } else {
      updatedPost = await Post.findByIdAndUpdate(postId, { $set: { [likeKey]: true } }, { new: true })
      message = "you liked this post"
      void createNotification({
        recipientId: String(post.userId),
        actorId: userId,
        type: "post_like",
        postId: String(post._id),
      })
    }

    const [formatted] = await presentPosts(req, [updatedPost])

    res.status(200).json({ message, updatedPost: formatted })
  } catch (e) {
    if (e.status === 403 && e.expose) {
      return res.status(403).json({ error: e.message })
    }
    next(e)
  }
}

/** List users who liked a post (from the post likes map keys). Supports ?page=&limit=. */
export const getPostLikers = async (req, res, next) => {
  try {
    const { postId } = req.params
    const post = await Post.findById(postId)
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    await assertVisibleUser(req, post.userId, "Post not found")
    const pagination = parseLikersPagination(req.query)
    const result = await resolveLikersPage(likesMapKeys(post.likes), pagination, {
      hideUserIds: await hiddenUserIdsForRequest(req),
    })
    res.status(200).json(result)
  } catch (e) {
    next(e)
  }
}

export const addComment = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    await assertFeatureEnabled(req, "commentsCreate")

    const { postId } = req.params
    const text = typeof req.body.text === "string" ? req.body.text.trim() : ""
    if (!text) {
      return res.status(400).json({ error: "Comment text is required" })
    }
    if (text.length > 2000) {
      return res.status(400).json({ error: "Comment is too long" })
    }

    const post = await Post.findById(postId)
    try {
      assertPostVisible(post, req)
    } catch (err) {
      if (err.status === 404) return res.status(404).json({ error: err.message })
      throw err
    }
    await assertNotBlocked(userId, post.userId)

    const postAuthorId = String(post.userId)
    if (postAuthorId !== String(userId)) {
      const author = await User.findById(postAuthorId).select("privacy").lean()
      if (
        !(await canViewAs(
          userId,
          postAuthorId,
          normalizePrivacy(author?.privacy).whoCanComment
        ))
      ) {
        throw privacyForbidden("Comments are restricted on this post")
      }
    }

    if ((post.comments?.length || 0) >= COMMENTS_PER_POST_MAX) {
      return res.status(400).json({
        error: `This post has reached the maximum of ${COMMENTS_PER_POST_MAX} comments`,
      })
    }

    const mentions = await resolveMentions({
      text,
      mentionedUserIds: req.body.mentionedUserIds,
      actorId: userId,
    })

    post.comments.push({ userId, text, likes: {}, mentions })
    await post.save()

    const added = post.comments[post.comments.length - 1]
    void createNotification({
      recipientId: String(post.userId),
      actorId: userId,
      type: "comment",
      postId: String(post._id),
      commentId: added?._id ? String(added._id) : null,
    })
    notifyMentions({
      recipientIds: newlyMentionedUserIds([], mentions),
      actorId: userId,
      postId: String(post._id),
      commentId: added?._id ? String(added._id) : null,
    })

    const [formatted] = await presentPosts(req, [post])
    res.status(201).json({ updatedPost: formatted })
  } catch (e) {
    if (e.status && e.expose) {
      return res.status(e.status).json({
        error: e.message,
        ...(e.code ? { code: e.code } : {}),
      })
    }
    next(e)
  }
}

export const likeComment = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    await assertFeatureEnabled(req, "likesComments")

    const { postId, commentId } = req.params
    const post = await Post.findById(postId)
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    const comment = post.comments.id(commentId)
    if (!comment) {
      return res.status(404).json({ error: "Comment not found" })
    }

    await assertNotBlocked(userId, comment.userId)
    await assertNotBlocked(userId, post.userId)

    if (!comment.likes) {
      comment.likes = new Map()
    }

    const likePath = `comments.$.likes.${userId}`
    const isLiked = Boolean(comment.likes?.get?.(userId))
    let message = ""
    let updatedPost
    if (isLiked) {
      updatedPost = await Post.findOneAndUpdate(
        { _id: postId, "comments._id": commentId },
        { $unset: { [likePath]: "" } },
        { new: true }
      )
      message = "Comment like removed"
    } else {
      updatedPost = await Post.findOneAndUpdate(
        { _id: postId, "comments._id": commentId },
        { $set: { [likePath]: true } },
        { new: true }
      )
      message = "Comment liked"
      void createNotification({
        recipientId: String(comment.userId),
        actorId: userId,
        type: "comment_like",
        postId: String(post._id),
        commentId: String(comment._id),
      })
    }

    if (!updatedPost) {
      return res.status(404).json({ error: "Comment not found" })
    }

    const [formatted] = await presentPosts(req, [updatedPost])
    res.status(200).json({ message, updatedPost: formatted })
  } catch (e) {
    next(e)
  }
}

/** List users who liked a comment (from the comment likes map keys). Supports ?page=&limit=. */
export const getCommentLikers = async (req, res, next) => {
  try {
    const { postId, commentId } = req.params
    const post = await Post.findById(postId)
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    await assertVisibleUser(req, post.userId, "Post not found")
    const comment = post.comments.id(commentId)
    if (!comment) {
      return res.status(404).json({ error: "Comment not found" })
    }

    const pagination = parseLikersPagination(req.query)
    const result = await resolveLikersPage(likesMapKeys(comment.likes), pagination, {
      hideUserIds: await hiddenUserIdsForRequest(req),
    })
    res.status(200).json(result)
  } catch (e) {
    next(e)
  }
}

export const editComment = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    await assertFeatureEnabled(req, "commentsEdit")

    const { postId, commentId } = req.params
    const text = typeof req.body.text === "string" ? req.body.text.trim() : ""
    if (!text) {
      return res.status(400).json({ error: "Comment text is required" })
    }
    if (text.length > 2000) {
      return res.status(400).json({ error: "Comment is too long" })
    }

    const post = await Post.findById(postId)
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    const comment = post.comments.id(commentId)
    if (!comment) {
      return res.status(404).json({ error: "Comment not found" })
    }

    if (String(comment.userId) !== String(userId)) {
      return res.status(403).json({ error: "You can only edit your own comments" })
    }

    const prevMentions = (comment.mentions || []).map(m =>
      m?.toObject ? m.toObject() : { userId: m?.userId, display: m?.display }
    )
    const mentions = await resolveMentions({
      text,
      mentionedUserIds: req.body.mentionedUserIds,
      actorId: userId,
    })

    const textChanged = comment.text !== text
    const mentionsChanged = JSON.stringify(prevMentions) !== JSON.stringify(mentions)
    comment.text = text
    comment.mentions = mentions
    if (textChanged || mentionsChanged) {
      comment.editedAt = new Date()
    }
    post.markModified("comments")
    await post.save()

    notifyMentions({
      recipientIds: newlyMentionedUserIds(prevMentions, mentions),
      actorId: userId,
      postId: String(post._id),
      commentId: String(comment._id),
    })

    const [formatted] = await presentPosts(req, [post])
    res.status(200).json({ message: "Comment updated", updatedPost: formatted })
  } catch (e) {
    if (e.status && e.expose) {
      return res.status(e.status).json({ error: e.message })
    }
    next(e)
  }
}

export const deleteComment = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const { postId, commentId } = req.params
    const post = await Post.findById(postId)
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    const comment = post.comments.id(commentId)
    if (!comment) {
      return res.status(404).json({ error: "Comment not found" })
    }

    const isOwner = String(comment.userId) === String(userId)
    const isAdmin = req.user?.role === "admin"
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: "You can only delete your own comments" })
    }
    // Owner delete respects flag; admin moderation always allowed.
    if (isOwner && !isAdmin) {
      await assertFeatureEnabled(req, "commentsDelete")
    }

    // Admin removing someone else's comment → soft-hide (recoverable). Owner (or admin own) → hard delete.
    const adminModerationHide = isAdmin && !isOwner
    if (adminModerationHide) {
      if (comment.isHiddenByAdmin) {
        return res.status(400).json({ error: "Comment is already hidden" })
      }
      const authorId = String(comment.userId)
      applyHideComment(comment, userId, "admin_remove")
      await post.save()
      void createNotification({
        recipientId: authorId,
        actorId: userId,
        type: "admin_comment_hide",
        postId: String(post._id),
        commentId: String(comment._id),
        skipBlockCheck: true,
      })
      const [formatted] = await presentPosts(req, [post])
      return res.status(200).json({ message: "Comment hidden", updatedPost: formatted, hidden: true })
    }

    comment.deleteOne()
    await post.save()

    const [formatted] = await presentPosts(req, [post])
    res.status(200).json({ message: "Comment deleted", updatedPost: formatted })
  } catch (e) {
    next(e)
  }
}

export const deletePost = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const { postId } = req.params
    const post = await Post.findById(postId)
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    const isOwner = String(post.userId) === String(userId)
    const isAdmin = req.user?.role === "admin"
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: "You can only delete your own posts" })
    }
    if (isOwner && !isAdmin) {
      await assertFeatureEnabled(req, "postsDelete")
    }

    const authorId = String(post.userId)

    // Admin removing someone else's post → soft-hide. Owner (or admin own) → hard delete.
    const adminModerationHide = isAdmin && !isOwner
    if (adminModerationHide) {
      if (post.isHiddenByAdmin) {
        return res.status(400).json({ error: "Post is already hidden" })
      }
      applyHidePost(post, userId, "admin_remove")
      await post.save()
      void createNotification({
        recipientId: authorId,
        actorId: userId,
        type: "admin_post_delete",
        postId: null,
        skipBlockCheck: true,
      })
      return res.status(200).json({ message: "Post hidden", postId, hidden: true })
    }

    await Post.findByIdAndDelete(postId)
    // Drop deleted post from everyone's bookmarks.
    await User.updateMany({ savedPosts: postId }, { $pull: { savedPosts: postId } })

    res.status(200).json({ message: "Post deleted", postId })
  } catch (e) {
    next(e)
  }
}

/** Update own post description and/or image (multipart optional `picture`). */
export const updatePost = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    await assertFeatureEnabled(req, "postsEdit")

    const { postId } = req.params
    const post = await Post.findById(postId)
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    if (String(post.userId) !== String(userId)) {
      return res.status(403).json({ error: "You can only edit your own posts" })
    }

    const hasDescriptionField = typeof req.body.description === "string"
    const description = hasDescriptionField ? req.body.description.trim() : (post.description || "").trim()

    const removeImageRaw = req.body.removeImage
    const removeImage = removeImageRaw === true || removeImageRaw === "true" || removeImageRaw === "1"

    let url = post.url || ""
    if (removeImage) {
      await assertFeatureEnabled(req, "postsImages")
      url = ""
    }
    if (req.file?.buffer) {
      await assertFeatureEnabled(req, "postsImages")
      const uploaded = await uploadImageBuffer(req.file.buffer, req.file.originalname, "/xivi/posts")
      url = uploaded.url || ""
    }

    if (!description && !url) {
      return res.status(400).json({ error: "Post must include text or an image" })
    }
    if (graphemeLength(description) > POST_DESCRIPTION_MAX) {
      return res.status(400).json({ error: `Post text must be ${POST_DESCRIPTION_MAX} characters or fewer` })
    }

    const prevMentions = (post.mentions || []).map(m =>
      m?.toObject ? m.toObject() : { userId: m?.userId, display: m?.display }
    )
    const mentions = await resolveMentions({
      text: description,
      mentionedUserIds: req.body.mentionedUserIds,
      actorId: userId,
    })

    const contentChanged =
      (post.description || "") !== description ||
      (post.url || "") !== url ||
      JSON.stringify(prevMentions) !== JSON.stringify(mentions)
    post.description = description
    post.url = url
    post.mentions = mentions
    if (contentChanged) {
      post.editedAt = new Date()
    }
    await post.save()

    notifyMentions({
      recipientIds: newlyMentionedUserIds(prevMentions, mentions),
      actorId: userId,
      postId: String(post._id),
    })

    const [formatted] = await presentPosts(req, [post])
    res.status(200).json({ message: "Post updated", updatedPost: formatted })
  } catch (e) {
    if (e.status && e.expose) {
      return res.status(e.status).json({ error: e.message })
    }
    if (e.message?.includes("IMAGEKIT_PRIVATE_KEY")) {
      return res.status(503).json({ error: "Image upload is not configured" })
    }
    next(e)
  }
}

/** Idempotent save: add post to JWT user's savedPosts (own or others’). */
export const savePost = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    await assertFeatureEnabled(req, "postsSave")

    const { postId } = req.params
    const post = await Post.findById(postId).select("_id userId")
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    await assertNotBlocked(userId, post.userId)

    const user = await User.findByIdAndUpdate(userId, { $addToSet: { savedPosts: post._id } }, { new: true }).select(
      "savedPosts"
    )

    if (!user) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    res.status(200).json({
      message: "Post saved",
      saved: true,
      savedPosts: (user.savedPosts || []).map(id => String(id)),
    })
  } catch (e) {
    next(e)
  }
}

/** Remove post from JWT user's savedPosts. */
export const unsavePost = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    await assertFeatureEnabled(req, "postsSave")

    const { postId } = req.params
    const post = await Post.findById(postId).select("_id")
    if (!post) {
      return res.status(404).json({ error: "Post not found" })
    }

    const user = await User.findByIdAndUpdate(userId, { $pull: { savedPosts: post._id } }, { new: true }).select(
      "savedPosts"
    )

    if (!user) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    res.status(200).json({
      message: "Post unsaved",
      saved: false,
      savedPosts: (user.savedPosts || []).map(id => String(id)),
    })
  } catch (e) {
    next(e)
  }
}

/** List posts the JWT user has saved (newest save first). Private to owner. Cursor = last post id. */
export const getSavedPosts = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const user = await User.findById(userId).select("savedPosts")
    if (!user) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const { limit } = parseCursorPagination(req.query)
    const cursorId = typeof req.query.cursor === "string" ? req.query.cursor.trim() : ""
    const idsNewestFirst = [...(user.savedPosts || [])].reverse().map(id => String(id))

    let start = 0
    if (cursorId) {
      const idx = idsNewestFirst.indexOf(cursorId)
      start = idx >= 0 ? idx + 1 : idsNewestFirst.length
    }

    const pageIds = idsNewestFirst.slice(start, start + limit + 1)
    const hasMore = pageIds.length > limit
    const sliceIds = hasMore ? pageIds.slice(0, limit) : pageIds

    if (sliceIds.length === 0) {
      return res.status(200).json({ posts: [], nextCursor: null, hasMore: false })
    }

    const hidden = await hiddenUserIdsForRequest(req)
    const posts = await Post.find(
      excludeHiddenPosts({
        _id: { $in: sliceIds },
        ...(hidden.length ? { userId: { $nin: hidden } } : {}),
      })
    )
    const byId = Object.fromEntries(posts.map(p => [String(p._id), p]))
    const ordered = sliceIds.map(id => byId[id]).filter(Boolean)
    const nextCursor = hasMore ? sliceIds[sliceIds.length - 1] : null

    res.status(200).json({
      posts: await withAuthors(ordered, { hideUserIds: hidden }),
      nextCursor,
      hasMore,
    })
  } catch (e) {
    next(e)
  }
}

/**
 * Posts the JWT user has liked (Map key = user id).
 * Sorted by post `createdAt` desc (document sort; not “liked at” time).
 */
export const getLikedPosts = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const { limit, cursorDate } = parseCursorPagination(req.query)
    const hidden = await hiddenUserIdsForRequest(req)
    const filter = excludeHiddenPosts({
      [`likes.${userId}`]: true,
      ...(cursorDate ? { createdAt: { $lt: cursorDate } } : {}),
    })
    excludeHiddenAuthors(filter, hidden)
    const docs = await Post.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
    const { pageDocs, nextCursor, hasMore } = pageFromDocs(docs, limit)
    res.status(200).json({
      posts: await withAuthors(pageDocs, { hideUserIds: hidden }),
      nextCursor,
      hasMore,
    })
  } catch (e) {
    next(e)
  }
}

/**
 * Distinct posts the JWT user has commented on.
 * Sorted by post `createdAt` desc (not newest-comment time).
 */
export const getCommentedPosts = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const { limit, cursorDate } = parseCursorPagination(req.query)
    const hidden = await hiddenUserIdsForRequest(req)
    const filter = excludeHiddenPosts({
      "comments.userId": String(userId),
      ...(cursorDate ? { createdAt: { $lt: cursorDate } } : {}),
    })
    excludeHiddenAuthors(filter, hidden)
    const docs = await Post.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
    const { pageDocs, nextCursor, hasMore } = pageFromDocs(docs, limit)
    res.status(200).json({
      posts: await withAuthors(pageDocs, { hideUserIds: hidden }),
      nextCursor,
      hasMore,
    })
  } catch (e) {
    next(e)
  }
}
