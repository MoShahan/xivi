export type AdminSummaryActivityDay = {
  day: string
  users: number
  posts: number
  reports: number
}

export type AdminSummaryReportsByStatus = {
  open: number
  dismissed: number
  actioned: number
}

export type AdminSummaryReportsByTargetType = {
  post: number
  comment: number
  user: number
}

export type AdminSummaryReasonCount = {
  reason: string
  count: number
}

export type AdminSummary = {
  usersTotal: number
  usersActive: number
  usersDeactivated: number
  usersAdmin: number
  postsTotal: number
  commentsTotal: number
  reportsOpen: number
  postsHidden: number
  commentsHidden: number
  reportsByStatus: AdminSummaryReportsByStatus
  reportsByTargetType: AdminSummaryReportsByTargetType
  reportsByReason: AdminSummaryReasonCount[]
  activity: AdminSummaryActivityDay[]
  generatedAt: string
}

export type AdminReportStatus = "open" | "dismissed" | "actioned"
export type AdminReportTargetType = "post" | "comment" | "user"
export type AdminReportResolutionAction =
  | "dismiss"
  | "hide_post"
  | "hide_comment"
  | "deactivate_user"

export type AdminReportUserSnap = {
  _id: string
  firstName: string
  lastName: string
  picturePath: string
  avatarColor?: string
  email?: string
  role?: string
  isActive?: boolean
}

export type AdminReportRow = {
  _id: string
  targetType: AdminReportTargetType
  targetPostId: string | null
  targetCommentId: string | null
  targetUserId: string | null
  reason: string
  customReason: string
  previewText: string
  previewImageUrl: string
  status: AdminReportStatus
  moderatorNote: string
  resolutionAction: AdminReportResolutionAction | null
  resolvedAt?: string | null
  createdAt?: string
  reporter?: AdminReportUserSnap | null
  targetUser?: AdminReportUserSnap | null
  openCountOnTarget?: number
  liveTarget?: {
    exists: boolean
    isHiddenByAdmin?: boolean
    postHidden?: boolean
    isActive?: boolean
    description?: string
    text?: string
    url?: string
    postId?: string
  } | null
  resolvedByUser?: AdminReportUserSnap | null
}

export type AdminReportsResponse = {
  reports: AdminReportRow[]
  page: number
  hasMore: boolean
}

export type AdminTakenDownPost = {
  _id: string
  userId: string
  description: string
  url: string
  hideReason: string
  hiddenAt: string | null
  createdAt?: string
  user: AdminReportUserSnap | null
}

export type AdminTakenDownComment = {
  _id: string
  postId: string
  userId: string
  text: string
  hideReason: string
  hiddenAt: string | null
  createdAt?: string
  postHidden: boolean
  postDescription: string
  user: AdminReportUserSnap | null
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

export type AdminMediaKind = "image" | "video" | "gif" | "audio"
export type AdminMediaStatus = "visible" | "hidden" | "all"

export type AdminMediaItem = {
  _id: string
  url: string
  mediaKind: AdminMediaKind
  description: string
  createdAt?: string
  isHiddenByAdmin: boolean
  user: {
    _id: string
    firstName: string
    lastName: string
    picturePath: string
    avatarColor?: string
  } | null
}

export type AdminMediaResponse = {
  items: AdminMediaItem[]
  kind: AdminMediaKind
  status: AdminMediaStatus
  page: number
  hasMore: boolean
}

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
