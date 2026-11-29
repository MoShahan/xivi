import Post from "../models/Post.js"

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
    series.push({ day: utcDayKey(d), users: 0, posts: 0 })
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
