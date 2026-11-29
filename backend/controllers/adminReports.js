import { escapeRegex, parseAdminPagePagination } from "../lib/adminPagination.js"
import { applyHideComment, applyHidePost } from "../lib/moderation.js"
import { createNotification } from "../lib/notifications.js"
import { isValidObjectId } from "../lib/objectId.js"
import { DEFAULT_AVATAR_COLOR } from "../lib/profileColors.js"
import {
  parseReportStatusFilter,
  parseResolutionAction,
  sameTargetFilter,
} from "../lib/reports.js"
import Post from "../models/Post.js"
import Report, { REPORT_REASONS, REPORT_TARGET_TYPES } from "../models/Report.js"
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
    email: u.email || undefined,
    role: u.role || "user",
    isActive: u.isActive !== false,
  }
}

function serializeReport(doc, extras = {}) {
  const preview = typeof doc.previewText === "string" ? doc.previewText : ""
  return {
    _id: String(doc._id),
    targetType: doc.targetType,
    targetPostId: doc.targetPostId ? String(doc.targetPostId) : null,
    targetCommentId: doc.targetCommentId || null,
    targetUserId: doc.targetUserId ? String(doc.targetUserId) : null,
    reason: doc.reason,
    customReason: doc.customReason || "",
    previewText:
      preview.length > PREVIEW && !extras.fullPreview ? `${preview.slice(0, PREVIEW)}...` : preview,
    previewImageUrl: doc.previewImageUrl || "",
    status: doc.status,
    moderatorNote: doc.moderatorNote || "",
    resolutionAction: doc.resolutionAction || null,
    resolvedAt: doc.resolvedAt ? new Date(doc.resolvedAt).toISOString() : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    ...extras,
  }
}

async function loadUserMap(ids) {
  // Filter before String(): String(null) === "null" is truthy and breaks ObjectId $in.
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
    .select("_id firstName lastName picturePath avatarColor email role isActive")
    .lean()
  return Object.fromEntries(users.map(u => [String(u._id), u]))
}

/**
 * GET /admin/reports
 */
export const listAdminReports = async (req, res, next) => {
  try {
    const { limit, page, skip } = parseAdminPagePagination(req.query)
    const status = parseReportStatusFilter(req.query.status)
    const targetTypeRaw =
      typeof req.query.targetType === "string" ? req.query.targetType.trim().toLowerCase() : ""
    const reasonRaw = typeof req.query.reason === "string" ? req.query.reason.trim().toLowerCase() : ""
    const q = typeof req.query.q === "string" ? req.query.q.trim() : ""

    const filter = {}
    if (status) filter.status = status
    if (REPORT_TARGET_TYPES.includes(targetTypeRaw)) filter.targetType = targetTypeRaw
    if (REPORT_REASONS.includes(reasonRaw)) filter.reason = reasonRaw
    if (q) {
      filter.previewText = new RegExp(escapeRegex(q), "i")
    }

    const docs = await Report.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1)
      .lean()

    const hasMore = docs.length > limit
    const pageDocs = hasMore ? docs.slice(0, limit) : docs

    const userIds = []
    for (const d of pageDocs) {
      if (d.reporterId) userIds.push(d.reporterId)
      if (d.targetUserId) userIds.push(d.targetUserId)
    }
    const byId = await loadUserMap(userIds)

    // Sibling open counts per targetKey among this page
    const keys = [...new Set(pageDocs.map(d => d.targetKey).filter(Boolean))]
    const openCounts = {}
    if (keys.length) {
      const counts = await Report.aggregate([
        { $match: { status: "open", targetKey: { $in: keys } } },
        { $group: { _id: "$targetKey", count: { $sum: 1 } } },
      ])
      for (const row of counts) openCounts[row._id] = row.count
    }

    res.status(200).json({
      reports: pageDocs.map(d =>
        serializeReport(d, {
          reporter: userSnap(byId[String(d.reporterId)]),
          targetUser: userSnap(byId[String(d.targetUserId)]),
          openCountOnTarget: openCounts[d.targetKey] || (d.status === "open" ? 1 : 0),
        })
      ),
      page,
      hasMore,
    })
  } catch (e) {
    next(e)
  }
}

/**
 * GET /admin/reports/:id
 */
export const getAdminReport = async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.id).lean()
    if (!report) {
      return res.status(404).json({ error: "Report not found" })
    }

    const byId = await loadUserMap([report.reporterId, report.targetUserId, report.resolvedBy])
    const relatedOpen = await Report.countDocuments({
      ...sameTargetFilter(report),
      status: "open",
    })

    let liveTarget = null
    if (report.targetType === "post" && report.targetPostId) {
      const post = await Post.findById(report.targetPostId).lean()
      if (post) {
        liveTarget = {
          exists: true,
          isHiddenByAdmin: Boolean(post.isHiddenByAdmin),
          description: post.description || "",
          url: post.url || "",
        }
      } else {
        liveTarget = { exists: false }
      }
    } else if (report.targetType === "comment" && report.targetPostId && report.targetCommentId) {
      const post = await Post.findById(report.targetPostId)
      const comment = post?.comments?.id?.(report.targetCommentId)
      if (post && comment) {
        liveTarget = {
          exists: true,
          isHiddenByAdmin: Boolean(comment.isHiddenByAdmin),
          postHidden: Boolean(post.isHiddenByAdmin),
          text: comment.text || "",
          postId: String(post._id),
        }
      } else {
        liveTarget = { exists: false }
      }
    } else if (report.targetType === "user") {
      const user = byId[String(report.targetUserId)]
      liveTarget = user
        ? { exists: true, isActive: user.isActive !== false }
        : { exists: false }
    }

    res.status(200).json({
      report: serializeReport(report, {
        fullPreview: true,
        reporter: userSnap(byId[String(report.reporterId)]),
        targetUser: userSnap(byId[String(report.targetUserId)]),
        resolvedByUser: userSnap(byId[String(report.resolvedBy)]),
        openCountOnTarget: relatedOpen,
        liveTarget,
      }),
    })
  } catch (e) {
    next(e)
  }
}

/**
 * PATCH /admin/reports/:id - resolve a report.
 * Body: { action, moderatorNote? }
 */
export const resolveAdminReport = async (req, res, next) => {
  try {
    const adminId = req.user?.id
    if (!adminId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const action = parseResolutionAction(req.body?.action)
    const note =
      typeof req.body?.moderatorNote === "string" ? req.body.moderatorNote.trim().slice(0, 500) : ""

    const report = await Report.findById(req.params.id)
    if (!report) {
      return res.status(404).json({ error: "Report not found" })
    }
    if (report.status !== "open") {
      return res.status(400).json({ error: "Report is already resolved" })
    }

    if (action === "hide_post") {
      if (report.targetType !== "post" || !report.targetPostId) {
        return res.status(400).json({ error: "This report is not for a post" })
      }
      const post = await Post.findById(report.targetPostId)
      if (!post) return res.status(404).json({ error: "Post not found" })
      const authorId = String(post.userId)
      const changed = applyHidePost(post, adminId, report.reason)
      if (changed) {
        await post.save()
        void createNotification({
          recipientId: authorId,
          actorId: adminId,
          type: "admin_post_delete",
          postId: null,
          skipBlockCheck: true,
        })
      }
    } else if (action === "hide_comment") {
      if (report.targetType !== "comment" || !report.targetPostId || !report.targetCommentId) {
        return res.status(400).json({ error: "This report is not for a comment" })
      }
      const post = await Post.findById(report.targetPostId)
      if (!post) return res.status(404).json({ error: "Post not found" })
      const comment = post.comments.id(report.targetCommentId)
      if (!comment) return res.status(404).json({ error: "Comment not found" })
      const authorId = String(comment.userId)
      const changed = applyHideComment(comment, adminId, report.reason)
      if (changed) {
        await post.save()
        void createNotification({
          recipientId: authorId,
          actorId: adminId,
          type: "admin_comment_hide",
          postId: String(post._id),
          commentId: String(comment._id),
          skipBlockCheck: true,
        })
      }
    } else if (action === "deactivate_user") {
      const target = await User.findById(report.targetUserId)
      if (!target) return res.status(404).json({ error: "User not found" })
      if (target.role === "admin") {
        return res.status(400).json({ error: "Cannot deactivate an admin account" })
      }
      if (String(target._id) === String(adminId)) {
        return res.status(400).json({ error: "Cannot deactivate your own account" })
      }
      if (target.isActive !== false) {
        target.isActive = false
        target.deactivatedAt = new Date()
        target.deactivatedBy = adminId
        await target.save()
      }
    }
    // dismiss: content stays

    const now = new Date()
    const status = action === "dismiss" ? "dismissed" : "actioned"

    await Report.updateMany(
      { ...sameTargetFilter(report), status: "open" },
      {
        $set: {
          status,
          resolvedBy: adminId,
          resolvedAt: now,
          moderatorNote: note,
          resolutionAction: action,
        },
      }
    )

    const updated = await Report.findById(report._id).lean()
    res.status(200).json({
      report: serializeReport(updated, { fullPreview: true }),
      message: action === "dismiss" ? "Report dismissed" : "Report actioned",
    })
  } catch (e) {
    if (e.status && e.expose) {
      return res.status(e.status).json({ error: e.message })
    }
    next(e)
  }
}
