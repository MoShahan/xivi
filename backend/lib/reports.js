import Post from "../models/Post.js"
import {
  CUSTOM_REASON_MAX,
  PREVIEW_TEXT_MAX,
  REPORT_REASONS,
  REPORT_RESOLUTION_ACTIONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
} from "../models/Report.js"
import User from "../models/User.js"

import { httpError } from "./blocks.js"
import { buildReportTargetKey } from "./moderation.js"

export { buildReportTargetKey }

/**
 * @param {unknown} body
 * @returns {{ reason: string, customReason: string }}
 */
export function parseReportReason(body = {}) {
  const reason = typeof body.reason === "string" ? body.reason.trim() : ""
  if (!REPORT_REASONS.includes(reason)) {
    throw httpError(400, "Choose a reason for this report")
  }

  let customReason = ""
  if (reason === "other") {
    customReason = typeof body.customReason === "string" ? body.customReason.trim() : ""
    if (!customReason) {
      throw httpError(400, "Please describe why you are reporting this")
    }
    if (customReason.length > CUSTOM_REASON_MAX) {
      throw httpError(400, `Custom reason must be ${CUSTOM_REASON_MAX} characters or fewer`)
    }
  }

  return { reason, customReason }
}

/**
 * @param {string} text
 */
export function clipPreview(text) {
  const raw = typeof text === "string" ? text.trim() : ""
  if (raw.length <= PREVIEW_TEXT_MAX) return raw
  return `${raw.slice(0, PREVIEW_TEXT_MAX - 3)}...`
}

/**
 * Resolve and validate a report target from the request body.
 * @param {unknown} body
 * @param {string} reporterId
 */
export async function resolveReportTarget(body = {}, reporterId) {
  const targetType = typeof body.targetType === "string" ? body.targetType.trim() : ""
  if (!REPORT_TARGET_TYPES.includes(targetType)) {
    throw httpError(400, "Invalid report target")
  }

  if (targetType === "post") {
    const postId = typeof body.postId === "string" ? body.postId.trim() : ""
    if (!postId) throw httpError(400, "postId is required")
    const post = await Post.findById(postId)
    if (!post || post.isHiddenByAdmin) throw httpError(404, "Post not found")
    if (String(post.userId) === String(reporterId)) {
      throw httpError(400, "You cannot report your own post")
    }
    return {
      targetType,
      targetPostId: post._id,
      targetCommentId: null,
      targetUserId: post.userId,
      targetKey: buildReportTargetKey("post", { postId: String(post._id), userId: String(post.userId) }),
      previewText: clipPreview(post.description || ""),
      previewImageUrl: post.url || "",
    }
  }

  if (targetType === "comment") {
    const postId = typeof body.postId === "string" ? body.postId.trim() : ""
    const commentId = typeof body.commentId === "string" ? body.commentId.trim() : ""
    if (!postId || !commentId) throw httpError(400, "postId and commentId are required")
    const post = await Post.findById(postId)
    if (!post || post.isHiddenByAdmin) throw httpError(404, "Post not found")
    const comment = post.comments.id(commentId)
    if (!comment || comment.isHiddenByAdmin) throw httpError(404, "Comment not found")
    if (String(comment.userId) === String(reporterId)) {
      throw httpError(400, "You cannot report your own comment")
    }
    return {
      targetType,
      targetPostId: post._id,
      targetCommentId: String(comment._id),
      targetUserId: comment.userId,
      targetKey: buildReportTargetKey("comment", {
        postId: String(post._id),
        commentId: String(comment._id),
        userId: String(comment.userId),
      }),
      previewText: clipPreview(comment.text || ""),
      previewImageUrl: "",
    }
  }

  // user
  const userId = typeof body.userId === "string" ? body.userId.trim() : ""
  if (!userId) throw httpError(400, "userId is required")
  if (String(userId) === String(reporterId)) {
    throw httpError(400, "You cannot report yourself")
  }
  const user = await User.findById(userId).select("_id firstName lastName role isActive")
  if (!user || user.isActive === false) throw httpError(404, "User not found")
  if (user.role === "admin") {
    throw httpError(400, "You cannot report an admin account")
  }
  return {
    targetType,
    targetPostId: null,
    targetCommentId: null,
    targetUserId: user._id,
    targetKey: buildReportTargetKey("user", { userId: String(user._id) }),
    previewText: clipPreview(`${user.firstName || ""} ${user.lastName || ""}`.trim()),
    previewImageUrl: "",
  }
}

/**
 * @param {string} status
 */
export function parseReportStatusFilter(statusRaw) {
  const status = typeof statusRaw === "string" ? statusRaw.trim().toLowerCase() : "open"
  if (status === "all") return null
  if (REPORT_STATUSES.includes(status)) return status
  return "open"
}

/**
 * @param {string} action
 */
export function parseResolutionAction(action) {
  const value = typeof action === "string" ? action.trim() : ""
  if (!REPORT_RESOLUTION_ACTIONS.includes(value)) {
    throw httpError(400, "Invalid resolution action")
  }
  return value
}

/**
 * Match filter for sibling reports on the same target.
 * @param {{ targetType: string, targetPostId?: unknown, targetCommentId?: string|null, targetUserId: unknown }} report
 */
export function sameTargetFilter(report) {
  if (report.targetType === "user") {
    return { targetType: "user", targetUserId: report.targetUserId }
  }
  if (report.targetType === "comment") {
    return {
      targetType: "comment",
      targetPostId: report.targetPostId,
      targetCommentId: report.targetCommentId,
    }
  }
  return { targetType: "post", targetPostId: report.targetPostId }
}
