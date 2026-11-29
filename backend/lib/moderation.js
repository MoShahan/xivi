import Post from "../models/Post.js"

import { httpError } from "./blocks.js"

/**
 * Build a stable target key for open-report uniqueness.
 * @param {"post"|"comment"|"user"} targetType
 * @param {{ postId?: string|null, commentId?: string|null, userId?: string|null }} ids
 */
export function buildReportTargetKey(targetType, ids = {}) {
  const postId = ids.postId ? String(ids.postId) : ""
  const commentId = ids.commentId ? String(ids.commentId) : ""
  const userId = ids.userId ? String(ids.userId) : ""
  return `${targetType}:${postId}:${commentId}:${userId}`
}

/**
 * Soft-hide a post (admin). Idempotent if already hidden.
 * @param {import("mongoose").Document} post
 * @param {string} adminId
 * @param {string} [reason]
 */
export function applyHidePost(post, adminId, reason = "") {
  if (post.isHiddenByAdmin) return false
  post.isHiddenByAdmin = true
  post.hiddenAt = new Date()
  post.hiddenBy = adminId
  post.hideReason = typeof reason === "string" ? reason.slice(0, 200) : ""
  return true
}

/**
 * Soft-hide an embedded comment (admin). Idempotent if already hidden.
 * @param {import("mongoose").Document} comment
 * @param {string} adminId
 * @param {string} [reason]
 */
export function applyHideComment(comment, adminId, reason = "") {
  if (comment.isHiddenByAdmin) return false
  comment.isHiddenByAdmin = true
  comment.hiddenAt = new Date()
  comment.hiddenBy = adminId
  comment.hideReason = typeof reason === "string" ? reason.slice(0, 200) : ""
  return true
}

/**
 * Clear admin soft-hide on a post.
 * @param {import("mongoose").Document} post
 */
export function applyRestorePost(post) {
  if (!post.isHiddenByAdmin) return false
  post.isHiddenByAdmin = false
  post.hiddenAt = null
  post.hiddenBy = null
  post.hideReason = ""
  return true
}

/**
 * Clear admin soft-hide on a comment.
 * @param {import("mongoose").Document} comment
 */
export function applyRestoreComment(comment) {
  if (!comment.isHiddenByAdmin) return false
  comment.isHiddenByAdmin = false
  comment.hiddenAt = null
  comment.hiddenBy = null
  comment.hideReason = ""
  return true
}

/**
 * Member feeds exclude admin-hidden posts.
 * @param {Record<string, unknown>} filter
 */
export function excludeHiddenPosts(filter) {
  filter.isHiddenByAdmin = { $ne: true }
  return filter
}

/**
 * @param {string} postId
 * @param {string} adminId
 * @param {string} [reason]
 */
export async function hidePostById(postId, adminId, reason = "") {
  const post = await Post.findById(postId)
  if (!post) throw httpError(404, "Post not found")
  const changed = applyHidePost(post, adminId, reason)
  if (changed) await post.save()
  return post
}

/**
 * @param {string} postId
 * @param {string} commentId
 * @param {string} adminId
 * @param {string} [reason]
 */
export async function hideCommentById(postId, commentId, adminId, reason = "") {
  const post = await Post.findById(postId)
  if (!post) throw httpError(404, "Post not found")
  const comment = post.comments.id(commentId)
  if (!comment) throw httpError(404, "Comment not found")
  const changed = applyHideComment(comment, adminId, reason)
  if (changed) await post.save()
  return { post, comment }
}

/**
 * @param {string} postId
 */
export async function restorePostById(postId) {
  const post = await Post.findById(postId)
  if (!post) throw httpError(404, "Post not found")
  if (!post.isHiddenByAdmin) throw httpError(400, "Post is not hidden")
  applyRestorePost(post)
  await post.save()
  return post
}

/**
 * @param {string} postId
 * @param {string} commentId
 */
export async function restoreCommentById(postId, commentId) {
  const post = await Post.findById(postId)
  if (!post) throw httpError(404, "Post not found")
  const comment = post.comments.id(commentId)
  if (!comment) throw httpError(404, "Comment not found")
  if (!comment.isHiddenByAdmin) throw httpError(400, "Comment is not hidden")
  applyRestoreComment(comment)
  await post.save()
  return { post, comment }
}
