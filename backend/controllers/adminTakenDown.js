import { escapeRegex, parseAdminPagePagination } from "../lib/adminPagination.js"
import { restoreCommentById, restorePostById } from "../lib/moderation.js"
import { isValidObjectId } from "../lib/objectId.js"
import { DEFAULT_AVATAR_COLOR } from "../lib/profileColors.js"
import Post from "../models/Post.js"
import User from "../models/User.js"

const PREVIEW = 160

function userSnap(u) {
  if (!u) return null
  return {
    _id: String(u._id),
    firstName: u.firstName,
    lastName: u.lastName,
    picturePath: u.picturePath || "",
    avatarColor: u.avatarColor || DEFAULT_AVATAR_COLOR,
  }
}

async function authorMap(ids) {
  const unique = [
    ...new Set(
      (ids || [])
        .filter(id => id != null && id !== "")
        .map(String)
        .filter(id => isValidObjectId(id))
    ),
  ]
  if (!unique.length) return {}
  const users = await User.find({ _id: { $in: unique } })
    .select("_id firstName lastName picturePath avatarColor")
    .lean()
  return Object.fromEntries(users.map(u => [String(u._id), u]))
}

/**
 * GET /admin/taken-down/posts
 */
export const listTakenDownPosts = async (req, res, next) => {
  try {
    const { limit, page, skip } = parseAdminPagePagination(req.query)
    const q = typeof req.query.q === "string" ? req.query.q.trim() : ""

    const filter = { isHiddenByAdmin: true }
    if (q) filter.description = new RegExp(escapeRegex(q), "i")

    const docs = await Post.find(filter)
      .sort({ hiddenAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit + 1)
      .lean()

    const hasMore = docs.length > limit
    const pageDocs = hasMore ? docs.slice(0, limit) : docs
    const byId = await authorMap(pageDocs.map(p => p.userId))

    res.status(200).json({
      posts: pageDocs.map(p => {
        const description = typeof p.description === "string" ? p.description : ""
        return {
          _id: String(p._id),
          userId: String(p.userId),
          description:
            description.length > PREVIEW ? `${description.slice(0, PREVIEW)}...` : description,
          url: p.url || "",
          hideReason: p.hideReason || "",
          hiddenAt: p.hiddenAt ? new Date(p.hiddenAt).toISOString() : null,
          createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
          user: userSnap(byId[String(p.userId)]),
        }
      }),
      page,
      hasMore,
    })
  } catch (e) {
    next(e)
  }
}

/**
 * GET /admin/taken-down/comments
 */
export const listTakenDownComments = async (req, res, next) => {
  try {
    const { limit, page, skip } = parseAdminPagePagination(req.query)
    const q = typeof req.query.q === "string" ? req.query.q.trim() : ""

    const matchStage = { "comments.isHiddenByAdmin": true }
    const pipeline = [
      { $match: matchStage },
      { $unwind: "$comments" },
      { $match: { "comments.isHiddenByAdmin": true } },
    ]
    if (q) {
      pipeline.push({ $match: { "comments.text": new RegExp(escapeRegex(q), "i") } })
    }
    pipeline.push(
      { $sort: { "comments.hiddenAt": -1, "comments.createdAt": -1 } },
      { $skip: skip },
      { $limit: limit + 1 },
      {
        $project: {
          postId: "$_id",
          postDescription: "$description",
          postHidden: "$isHiddenByAdmin",
          comment: "$comments",
        },
      }
    )

    const docs = await Post.aggregate(pipeline)
    const hasMore = docs.length > limit
    const pageDocs = hasMore ? docs.slice(0, limit) : docs
    const byId = await authorMap(pageDocs.map(d => d.comment?.userId))

    res.status(200).json({
      comments: pageDocs.map(d => {
        const text = typeof d.comment?.text === "string" ? d.comment.text : ""
        const postDescription = typeof d.postDescription === "string" ? d.postDescription : ""
        return {
          _id: String(d.comment._id),
          postId: String(d.postId),
          userId: String(d.comment.userId),
          text: text.length > PREVIEW ? `${text.slice(0, PREVIEW)}...` : text,
          hideReason: d.comment.hideReason || "",
          hiddenAt: d.comment.hiddenAt ? new Date(d.comment.hiddenAt).toISOString() : null,
          createdAt: d.comment.createdAt ? new Date(d.comment.createdAt).toISOString() : undefined,
          postHidden: Boolean(d.postHidden),
          postDescription:
            postDescription.length > PREVIEW
              ? `${postDescription.slice(0, PREVIEW)}...`
              : postDescription,
          user: userSnap(byId[String(d.comment.userId)]),
        }
      }),
      page,
      hasMore,
    })
  } catch (e) {
    next(e)
  }
}

/**
 * POST /admin/posts/:postId/restore
 */
export const restoreAdminPost = async (req, res, next) => {
  try {
    const post = await restorePostById(req.params.postId)
    res.status(200).json({
      message: "Post restored",
      postId: String(post._id),
    })
  } catch (e) {
    if (e.status && e.expose) {
      return res.status(e.status).json({ error: e.message })
    }
    next(e)
  }
}

/**
 * POST /admin/posts/:postId/comments/:commentId/restore
 */
export const restoreAdminComment = async (req, res, next) => {
  try {
    const { post, comment } = await restoreCommentById(req.params.postId, req.params.commentId)
    res.status(200).json({
      message: "Comment restored",
      postId: String(post._id),
      commentId: String(comment._id),
    })
  } catch (e) {
    if (e.status && e.expose) {
      return res.status(e.status).json({ error: e.message })
    }
    next(e)
  }
}
