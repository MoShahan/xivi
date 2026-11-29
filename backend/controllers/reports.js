import { parseReportReason, resolveReportTarget } from "../lib/reports.js"
import Report from "../models/Report.js"

/**
 * POST /reports - create an open report (member).
 */
export const createReport = async (req, res, next) => {
  try {
    const reporterId = req.user?.id
    if (!reporterId) {
      return res.status(401).json({ error: "Unauthenticated" })
    }

    const { reason, customReason } = parseReportReason(req.body)
    const target = await resolveReportTarget(req.body, reporterId)

    const existing = await Report.findOne({
      reporterId,
      targetKey: target.targetKey,
      status: "open",
    }).lean()
    if (existing) {
      return res.status(409).json({ error: "You already reported this" })
    }

    const report = await Report.create({
      reporterId,
      targetType: target.targetType,
      targetKey: target.targetKey,
      targetPostId: target.targetPostId,
      targetCommentId: target.targetCommentId,
      targetUserId: target.targetUserId,
      reason,
      customReason,
      previewText: target.previewText,
      previewImageUrl: target.previewImageUrl,
      status: "open",
    })

    res.status(201).json({
      report: {
        _id: String(report._id),
        targetType: report.targetType,
        reason: report.reason,
        status: report.status,
        createdAt: report.createdAt?.toISOString?.() || new Date(report.createdAt).toISOString(),
      },
    })
  } catch (e) {
    if (e.status && e.expose) {
      return res.status(e.status).json({ error: e.message })
    }
    // Duplicate open report race
    if (e?.code === 11000) {
      return res.status(409).json({ error: "You already reported this" })
    }
    next(e)
  }
}
