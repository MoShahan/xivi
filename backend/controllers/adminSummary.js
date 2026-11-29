import {
  activityByDay,
  activityWindowStart,
  countCommentsTotal,
  emptyActivitySeries,
} from "../lib/adminStats.js"
import Post from "../models/Post.js"
import User from "../models/User.js"

/**
 * GET /admin/summary - dashboard totals + 14-day activity (admin only).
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
      userActivity,
      postActivity,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isActive: { $ne: false } }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ role: "admin" }),
      Post.countDocuments({}),
      countCommentsTotal(),
      activityByDay(User, since),
      activityByDay(Post, since),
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

    res.status(200).json({
      usersTotal,
      usersActive,
      usersDeactivated,
      usersAdmin,
      postsTotal,
      commentsTotal,
      activity,
      generatedAt: new Date().toISOString(),
    })
  } catch (e) {
    next(e)
  }
}
