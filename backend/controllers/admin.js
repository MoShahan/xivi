import { DEFAULT_AVATAR_COLOR } from "../lib/profileColors.js"
import Post from "../models/Post.js"
import User from "../models/User.js"

const ACTIVITY_DAYS = 14
const ADMIN_LIST_DEFAULT = 20
const ADMIN_LIST_MAX = 30
const DESCRIPTION_PREVIEW = 160

const ADMIN_USER_FIELDS =
  "_id firstName lastName email picturePath avatarColor role isActive createdAt deactivatedAt"

function parseAdminPagePagination(query = {}) {
  const rawLimit = Number.parseInt(String(query.limit ?? String(ADMIN_LIST_DEFAULT)), 10)
  const limit = Math.min(
    ADMIN_LIST_MAX,
    Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : ADMIN_LIST_DEFAULT
  )
  const rawPage = Number.parseInt(String(query.page ?? "1"), 10)
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
  return { limit, page, skip: (page - 1) * limit }
}

/** @returns {{ sort: "createdAt" | "name", order: "asc" | "desc" }} */
function parseAdminUserSort(query = {}) {
  const sortRaw = typeof query.sort === "string" ? query.sort.trim().toLowerCase() : "createdAt"
  const sort = sortRaw === "name" ? "name" : "createdAt"
  const orderRaw = typeof query.order === "string" ? query.order.trim().toLowerCase() : "desc"
  const order = orderRaw === "asc" ? "asc" : "desc"
  return { sort, order }
}

function adminUserSortSpec(sort, order) {
  const dir = order === "asc" ? 1 : -1
  if (sort === "name") {
    return { lastName: dir, firstName: dir, _id: dir }
  }
  return { createdAt: dir, _id: dir }
}

function escapeRegex(raw) {
  return String(raw).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function utcDayKey(date) {
  const d = new Date(date)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, "0")
  const day = String(d.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function activityWindowStart() {
  const start = new Date()
  start.setUTCHours(0, 0, 0, 0)
  start.setUTCDate(start.getUTCDate() - (ACTIVITY_DAYS - 1))
  return start
}

function emptyActivitySeries(start) {
  const series = []
  for (let i = 0; i < ACTIVITY_DAYS; i++) {
    const d = new Date(start)
    d.setUTCDate(start.getUTCDate() + i)
    series.push({ day: utcDayKey(d), users: 0, posts: 0 })
  }
  return series
}

async function countCommentsTotal() {
  const rows = await Post.aggregate([
    { $project: { n: { $size: { $ifNull: ["$comments", []] } } } },
    { $group: { _id: null, total: { $sum: "$n" } } },
  ])
  return rows[0]?.total || 0
}

async function activityByDay(Model, since) {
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

/**
 * GET /admin/users?q=&status=&sort=&order=&page=&limit=
 * status: all | active | deactivated | admin
 * sort: createdAt | name
 * order: asc | desc
 */
export const listAdminUsers = async (req, res, next) => {
  try {
    const { limit, page, skip } = parseAdminPagePagination(req.query)
    const { sort, order } = parseAdminUserSort(req.query)
    const q = typeof req.query.q === "string" ? req.query.q.trim() : ""
    const statusRaw = typeof req.query.status === "string" ? req.query.status.trim().toLowerCase() : "all"
    const status = ["active", "deactivated", "admin", "all"].includes(statusRaw) ? statusRaw : "all"

    const filter = {}

    if (status === "active") {
      filter.isActive = { $ne: false }
    } else if (status === "deactivated") {
      filter.isActive = false
    } else if (status === "admin") {
      filter.role = "admin"
    }

    if (q) {
      const re = new RegExp(escapeRegex(q), "i")
      filter.$or = [{ firstName: re }, { lastName: re }, { email: re }]
    }

    const docs = await User.find(filter)
      .select(ADMIN_USER_FIELDS)
      .sort(adminUserSortSpec(sort, order))
      .skip(skip)
      .limit(limit + 1)
      .lean()

    const hasMore = docs.length > limit
    const pageDocs = hasMore ? docs.slice(0, limit) : docs

    res.status(200).json({
      users: pageDocs.map(u => ({
        _id: String(u._id),
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email || "",
        picturePath: u.picturePath || "",
        avatarColor: u.avatarColor || DEFAULT_AVATAR_COLOR,
        role: u.role || "user",
        isActive: u.isActive !== false,
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : undefined,
        deactivatedAt: u.deactivatedAt ? new Date(u.deactivatedAt).toISOString() : null,
      })),
      page,
      hasMore,
      sort,
      order,
    })
  } catch (e) {
    next(e)
  }
}

/** @returns {{ sort: "createdAt" | "likes" | "comments", order: "asc" | "desc" }} */
function parseAdminPostSort(query = {}) {
  const sortRaw = typeof query.sort === "string" ? query.sort.trim().toLowerCase() : "createdAt"
  const sort = sortRaw === "likes" || sortRaw === "comments" ? sortRaw : "createdAt"
  const orderRaw = typeof query.order === "string" ? query.order.trim().toLowerCase() : "desc"
  const order = orderRaw === "asc" ? "asc" : "desc"
  return { sort, order }
}

function adminPostSortSpec(sort, order) {
  const dir = order === "asc" ? 1 : -1
  if (sort === "likes") return { likeCount: dir, _id: dir }
  if (sort === "comments") return { commentCount: dir, _id: dir }
  return { createdAt: dir, _id: dir }
}

/**
 * GET /admin/posts?q=&sort=&order=&page=&limit=
 * sort: createdAt | likes | comments
 * order: asc | desc
 */
export const listAdminPosts = async (req, res, next) => {
  try {
    const { limit, page, skip } = parseAdminPagePagination(req.query)
    const { sort, order } = parseAdminPostSort(req.query)
    const q = typeof req.query.q === "string" ? req.query.q.trim() : ""

    const filter = {}
    if (q) {
      filter.description = new RegExp(escapeRegex(q), "i")
    }

    const docs = await Post.aggregate([
      { $match: filter },
      {
        $addFields: {
          likeCount: {
            $size: {
              $objectToArray: { $ifNull: ["$likes", {}] },
            },
          },
          commentCount: { $size: { $ifNull: ["$comments", []] } },
        },
      },
      { $sort: adminPostSortSpec(sort, order) },
      { $skip: skip },
      { $limit: limit + 1 },
      {
        $project: {
          userId: 1,
          description: 1,
          url: 1,
          createdAt: 1,
          likeCount: 1,
          commentCount: 1,
        },
      },
    ])

    const hasMore = docs.length > limit
    const pageDocs = hasMore ? docs.slice(0, limit) : docs

    const authorIds = [...new Set(pageDocs.map(p => String(p.userId)).filter(Boolean))]
    const authors = authorIds.length
      ? await User.find({ _id: { $in: authorIds } })
          .select("_id firstName lastName picturePath avatarColor")
          .lean()
      : []
    const authorById = Object.fromEntries(authors.map(u => [String(u._id), u]))

    res.status(200).json({
      posts: pageDocs.map(p => {
        const author = authorById[String(p.userId)]
        const description = typeof p.description === "string" ? p.description : ""
        return {
          _id: String(p._id),
          userId: String(p.userId),
          description:
            description.length > DESCRIPTION_PREVIEW
              ? `${description.slice(0, DESCRIPTION_PREVIEW)}...`
              : description,
          url: p.url || "",
          createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
          likeCount: p.likeCount || 0,
          commentCount: p.commentCount || 0,
          user: author
            ? {
                _id: String(author._id),
                firstName: author.firstName,
                lastName: author.lastName,
                picturePath: author.picturePath || "",
                avatarColor: author.avatarColor || DEFAULT_AVATAR_COLOR,
              }
            : null,
        }
      }),
      page,
      hasMore,
      sort,
      order,
    })
  } catch (e) {
    next(e)
  }
}
