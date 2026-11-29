/**
 * @returns {{ sort: "createdAt" | "name", order: "asc" | "desc" }}
 */
export function parseAdminUserSort(query = {}) {
  const sortRaw = typeof query.sort === "string" ? query.sort.trim().toLowerCase() : "createdAt"
  const sort = sortRaw === "name" ? "name" : "createdAt"
  const orderRaw = typeof query.order === "string" ? query.order.trim().toLowerCase() : "desc"
  const order = orderRaw === "asc" ? "asc" : "desc"
  return { sort, order }
}

export function adminUserSortSpec(sort, order) {
  const dir = order === "asc" ? 1 : -1
  if (sort === "name") {
    return { lastName: dir, firstName: dir, _id: dir }
  }
  return { createdAt: dir, _id: dir }
}

/**
 * @returns {{ sort: "createdAt" | "likes" | "comments", order: "asc" | "desc" }}
 */
export function parseAdminPostSort(query = {}) {
  const sortRaw = typeof query.sort === "string" ? query.sort.trim().toLowerCase() : "createdAt"
  const sort = sortRaw === "likes" || sortRaw === "comments" ? sortRaw : "createdAt"
  const orderRaw = typeof query.order === "string" ? query.order.trim().toLowerCase() : "desc"
  const order = orderRaw === "asc" ? "asc" : "desc"
  return { sort, order }
}

export function adminPostSortSpec(sort, order) {
  const dir = order === "asc" ? 1 : -1
  if (sort === "likes") return { likeCount: dir, _id: dir }
  if (sort === "comments") return { commentCount: dir, _id: dir }
  return { createdAt: dir, _id: dir }
}
