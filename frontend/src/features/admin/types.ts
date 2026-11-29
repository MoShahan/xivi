export type AdminSummaryActivityDay = {
  day: string
  users: number
  posts: number
}

export type AdminSummary = {
  usersTotal: number
  usersActive: number
  usersDeactivated: number
  usersAdmin: number
  postsTotal: number
  commentsTotal: number
  activity: AdminSummaryActivityDay[]
  generatedAt: string
}

export type AdminUserRow = {
  _id: string
  firstName: string
  lastName: string
  email: string
  picturePath: string
  avatarColor?: string
  role: "user" | "admin"
  isActive: boolean
  createdAt?: string
  deactivatedAt?: string | null
}

export type AdminUserSort = "createdAt" | "name"
export type AdminUserOrder = "asc" | "desc"

export type AdminUsersResponse = {
  users: AdminUserRow[]
  page: number
  hasMore: boolean
  sort: AdminUserSort
  order: AdminUserOrder
}

export type AdminPostRow = {
  _id: string
  userId: string
  description: string
  url: string
  createdAt?: string
  likeCount: number
  commentCount: number
  user: {
    _id: string
    firstName: string
    lastName: string
    picturePath: string
    avatarColor?: string
  } | null
}

export type AdminPostSort = "createdAt" | "likes" | "comments"
export type AdminPostOrder = "asc" | "desc"

export type AdminPostsResponse = {
  posts: AdminPostRow[]
  page: number
  hasMore: boolean
  sort: AdminPostSort
  order: AdminPostOrder
}

export type AdminUserStatusFilter = "all" | "active" | "deactivated" | "admin"

/** Combined UI value for the sort select. */
export type AdminUserSortOption =
  | "createdAt_desc"
  | "createdAt_asc"
  | "name_asc"
  | "name_desc"

export function parseAdminUserSortOption(value: string): {
  sort: AdminUserSort
  order: AdminUserOrder
} {
  switch (value) {
    case "createdAt_asc":
      return { sort: "createdAt", order: "asc" }
    case "name_asc":
      return { sort: "name", order: "asc" }
    case "name_desc":
      return { sort: "name", order: "desc" }
    case "createdAt_desc":
    default:
      return { sort: "createdAt", order: "desc" }
  }
}

/** Combined UI value for the admin posts sort select. */
export type AdminPostSortOption =
  | "createdAt_desc"
  | "createdAt_asc"
  | "likes_desc"
  | "likes_asc"
  | "comments_desc"
  | "comments_asc"

export function parseAdminPostSortOption(value: string): {
  sort: AdminPostSort
  order: AdminPostOrder
} {
  switch (value) {
    case "createdAt_asc":
      return { sort: "createdAt", order: "asc" }
    case "likes_desc":
      return { sort: "likes", order: "desc" }
    case "likes_asc":
      return { sort: "likes", order: "asc" }
    case "comments_desc":
      return { sort: "comments", order: "desc" }
    case "comments_asc":
      return { sort: "comments", order: "asc" }
    case "createdAt_desc":
    default:
      return { sort: "createdAt", order: "desc" }
  }
}
