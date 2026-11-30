import type { PrivacySettings } from "@/lib/privacy"

/** Friend list item as returned by the API (formatted objects, not raw ids). */
export type Friend = {
  _id: string
  firstName: string
  lastName: string
  occupation?: string
  location?: string
  picturePath?: string
  avatarColor?: string
  /** @deprecated Prefer `_id`; kept for older persisted Redux state. */
  id?: string
  /** @deprecated Prefer `picturePath`. */
  url?: string
}

export type UserRole = "user" | "admin"

export type User = {
  _id: string
  firstName: string
  lastName: string
  email?: string
  picturePath: string
  /** Site role (`admin` can moderate). */
  role?: UserRole
  /** Soft-active flag; deactivated users cannot log in. */
  isActive?: boolean
  /** Initials avatar background when no photo (allowlisted hex). */
  avatarColor?: string
  /** Solid profile header/cover color (allowlisted hex). */
  coverColor?: string
  friends: Friend[]
  /** User ids I follow (one-way). Private to me (session/auth payloads). */
  following?: string[]
  /** Public relationship counts (prefer these over array lengths on profiles). Null when hidden. */
  friendCount?: number | null
  followerCount?: number | null
  followingCount?: number | null
  /** True when the viewer may not see this count (show lock placeholder). */
  friendsCountHidden?: boolean
  followersCountHidden?: boolean
  followingCountHidden?: boolean
  /** Own privacy prefs (self payloads / settings only). */
  privacy?: PrivacySettings
  /** Post ids the user has bookmarked (private). */
  savedPosts?: string[]
  location?: string
  occupation?: string
  facebook?: string
  x?: string
  linkedin?: string
  instagram?: string
  viewedProfile?: number
  /** Account creation time (ISO). */
  createdAt?: string
  /** Present on GET /users/:id when the viewer blocked this person (limited payload). */
  blockedByMe?: boolean
  /** People the signed-in user has blocked (own profile only). */
  blockedCount?: number
}

export type BlockReason =
  | "harassment"
  | "bullying"
  | "hate_speech"
  | "offensive"
  | "spam"
  | "impersonation"
  | "fake_account"
  | "dont_want"
  | "other"

export type BlockedUser = Friend & {
  reason: BlockReason
  customReason?: string
  blockedAt?: string
}

export type PaginatedBlocks = {
  users: BlockedUser[]
  nextCursor: string | null
  hasMore: boolean
  total: number
}

/** Paginated people list (`/users/:id/friends|followers|following`). */
export type PaginatedPeople = {
  users: (Friend & {
    relationship?: {
      isFriend: boolean
      isFollowing: boolean
      outgoingRequestId: string | null
      incomingRequestId: string | null
      blockedByMe?: boolean
    }
  })[]
  nextCursor: string | null
  hasMore: boolean
  total: number
}

export type PeopleListTab = "friends" | "followers" | "following"

/** Public discover / search row (safe fields only). */
export type DiscoverUser = {
  _id: string
  firstName: string
  lastName: string
  picturePath?: string
  avatarColor?: string
  location?: string
  occupation?: string
  /** Account creation time (ISO). */
  createdAt?: string
  relationship?: {
    isFriend: boolean
    isFollowing: boolean
    outgoingRequestId: string | null
    incomingRequestId: string | null
    blockedByMe?: boolean
  }
}

/** Post likes are a Map on the server, serialized as an object keyed by user id. */
export type PostLikes = Record<string, boolean>

/** Stored @mention target (`@${display}` in text). */
export type TextMention = {
  userId: string
  display: string
  firstName?: string
  lastName?: string
  picturePath?: string
  avatarColor?: string
}

export type PostComment = {
  _id?: string
  userId: string
  text: string
  createdAt?: string
  /** Set when the comment text was edited. */
  editedAt?: string | null
  /** Comment likes keyed by user id (same shape as post likes). */
  likes?: PostLikes
  mentions?: TextMention[]
  user?: Pick<User, "firstName" | "lastName" | "picturePath" | "avatarColor"> | null
}

export type Post = {
  _id: string
  userId: string
  description: string
  url?: string
  likes: PostLikes
  comments: PostComment[]
  mentions?: TextMention[]
  createdAt?: string
  updatedAt?: string
  /** Set when description or image was edited (not on like / comment). */
  editedAt?: string | null
  /** Viewer may comment on this post (author privacy). Defaults true when omitted. */
  canComment?: boolean
  user?: Pick<User, "firstName" | "lastName" | "location" | "picturePath" | "avatarColor"> | null
}

export type PaginatedPosts = {
  posts: Post[]
  nextCursor: string | null
  hasMore: boolean
}

export type AuthState = {
  mode: "light" | "dark"
  user: User | null
  posts: Post[]
  accessToken: string | null
  refreshToken: string | null
}

export type LoginFormValues = {
  email: string
  password: string
}

export type RegisterFormValues = {
  firstName: string
  lastName: string
  email: string
  password: string
  cPassword: string
}

export type CreatePostFormValues = {
  description: string
  picture: File | null
}

export type ApiErrorBody = {
  msg?: string
  error?: string
  code?: string
}

/** Resolve a friend entry id whether it is a formatted object or a legacy string id. */
export function friendIdOf(friend: Friend | string | null | undefined): string {
  if (friend == null) return ""
  if (typeof friend === "string") return friend
  return String(friend._id ?? friend.id ?? "")
}

/** Compare Mongo user ids safely (string / ObjectId / undefined). */
export function sameUserId(a: string | null | undefined, b: string | null | undefined): boolean {
  if (a == null || b == null || a === "" || b === "") return false
  return String(a) === String(b)
}
