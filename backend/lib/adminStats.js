import Post from "../models/Post.js"
import Report, {
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
} from "../models/Report.js"

export const ACTIVITY_DAYS = 14

function utcDayKey(date) {
  const d = new Date(date)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, "0")
  const day = String(d.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function activityWindowStart(days = ACTIVITY_DAYS) {
  const start = new Date()
  start.setUTCHours(0, 0, 0, 0)
  start.setUTCDate(start.getUTCDate() - (days - 1))
  return start
}

export function emptyActivitySeries(start, days = ACTIVITY_DAYS) {
  const series = []
  for (let i = 0; i < days; i++) {
    const d = new Date(start)
    d.setUTCDate(start.getUTCDate() + i)
    series.push({ day: utcDayKey(d), users: 0, posts: 0, reports: 0 })
  }
  return series
}

export async function countCommentsTotal() {
  const rows = await Post.aggregate([
    { $project: { n: { $size: { $ifNull: ["$comments", []] } } } },
    { $group: { _id: null, total: { $sum: "$n" } } },
  ])
  return rows[0]?.total || 0
}

export async function countHiddenComments() {
  const rows = await Post.aggregate([
    { $unwind: "$comments" },
    { $match: { "comments.isHiddenByAdmin": true } },
    { $count: "total" },
  ])
  return rows[0]?.total || 0
}

export async function activityByDay(Model, since) {
  return Model.aggregate([
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" },
        },
        count: { $sum: 1 },
      },
    },
  ])
}

/**
 * Group reports by a string field into a fixed key map (missing keys = 0).
 * @param {string} field
 * @param {string[]} keys
 * @returns {Promise<Record<string, number>>}
 */
export async function countReportsByField(field, keys) {
  const rows = await Report.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }])
  const out = Object.fromEntries(keys.map(k => [k, 0]))
  for (const row of rows) {
    if (row._id != null && Object.prototype.hasOwnProperty.call(out, row._id)) {
      out[row._id] = row.count
    }
  }
  return out
}

/**
 * Reports by reason, highest first. Always includes every known reason (0 when absent).
 * @returns {Promise<Array<{ reason: string, count: number }>>}
 */
export async function reportsByReason() {
  const rows = await Report.aggregate([
    { $group: { _id: "$reason", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  ])
  const byReason = Object.fromEntries(REPORT_REASONS.map(r => [r, 0]))
  for (const row of rows) {
    if (row._id != null && Object.prototype.hasOwnProperty.call(byReason, row._id)) {
      byReason[row._id] = row.count
    }
  }
  return REPORT_REASONS.map(reason => ({ reason, count: byReason[reason] })).sort(
    (a, b) => b.count - a.count || a.reason.localeCompare(b.reason)
  )
}

export async function reportBreakdowns() {
  const [byStatus, byTargetType, byReason] = await Promise.all([
    countReportsByField("status", REPORT_STATUSES),
    countReportsByField("targetType", REPORT_TARGET_TYPES),
    reportsByReason(),
  ])
  return { byStatus, byTargetType, byReason }
}
