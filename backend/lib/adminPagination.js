export const ADMIN_LIST_DEFAULT = 20
export const ADMIN_LIST_MAX = 30

/**
 * Page-based pagination for admin list endpoints.
 * @param {Record<string, unknown>} query
 */
export function parseAdminPagePagination(query = {}) {
  const rawLimit = Number.parseInt(String(query.limit ?? String(ADMIN_LIST_DEFAULT)), 10)
  const limit = Math.min(
    ADMIN_LIST_MAX,
    Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : ADMIN_LIST_DEFAULT
  )
  const rawPage = Number.parseInt(String(query.page ?? "1"), 10)
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
  return { limit, page, skip: (page - 1) * limit }
}

export function escapeRegex(raw) {
  return String(raw).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
