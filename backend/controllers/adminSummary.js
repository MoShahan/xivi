import {
  activityByDay,
  activityWindowStart,
  countCommentsTotal,
  countHiddenComments,
  emptyActivitySeries,
  reportBreakdowns,
} from "../lib/adminStats.js"
import Post from "../models/Post.js"
import Report from "../models/Report.js"
import User from "../models/User.js"

/**
 * GET /admin/summary - dashboard totals + chart series (admin only).
 */
export const getAdminSummary = async (req, res, next) => {
  try {
    const since = activityWindowStart()

    const [
      usersTotal,
      usersActive,
      usersDeactivated,
      usersAdmin,
      postsTotal,
      commentsTotal,
      reportsOpen,
      postsHidden,
      commentsHidden,
      userActivity,
      postActivity,
      reportActivity,
      reportCharts,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isActive: { $ne: false } }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ role: "admin" }),
      Post.countDocuments({ isHiddenByAdmin: { $ne: true } }),
      countCommentsTotal(),
      Report.countDocuments({ status: "open" }),
      Post.countDocuments({ isHiddenByAdmin: true }),
      countHiddenComments(),
      activityByDay(User, since),
      activityByDay(Post, since),
      activityByDay(Report, since),
      reportBreakdowns(),
    ])

    const activity = emptyActivitySeries(since)
    const byDay = Object.fromEntries(activity.map(row => [row.day, row]))
    for (const row of userActivity) {
      const slot = byDay[row._id]
      if (slot) slot.users = row.count
    }
    for (const row of postActivity) {
      const slot = byDay[row._id]
      if (slot) slot.posts = row.count
    }
    for (const row of reportActivity) {
      const slot = byDay[row._id]
      if (slot) slot.reports = row.count
    }

    res.status(200).json({
      usersTotal,
      usersActive,
      usersDeactivated,
      usersAdmin,
      postsTotal,
      commentsTotal,
      reportsOpen,
      postsHidden,
      commentsHidden,
      reportsByStatus: reportCharts.byStatus,
      reportsByTargetType: reportCharts.byTargetType,
      reportsByReason: reportCharts.byReason,
      activity,
      generatedAt: new Date().toISOString(),
    })
  } catch (e) {
    next(e)
  }
}
