import { escapeRegex, parseAdminPagePagination } from "../lib/adminPagination.js"
import { adminUserSortSpec, parseAdminUserSort } from "../lib/adminSort.js"
import { DEFAULT_AVATAR_COLOR } from "../lib/profileColors.js"
import User from "../models/User.js"

const ADMIN_USER_FIELDS =
  "_id firstName lastName email picturePath avatarColor role isActive createdAt deactivatedAt"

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
