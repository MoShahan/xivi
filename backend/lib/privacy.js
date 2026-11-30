import User from "../models/User.js"

import { httpError } from "./blocks.js"
import { getRelationship } from "./relationships.js"

export const PRIVACY_AUDIENCES = Object.freeze(["everyone", "followers", "only_me"])

export const PRIVACY_KEYS = Object.freeze([
  "friendsCount",
  "friendsList",
  "followersCount",
  "followersList",
  "followingCount",
  "followingList",
  "lastSeen",
  "whoCanMessage",
  "whoCanComment",
  "whoCanMention",
])

export const PRIVACY_RESTRICTED = "PRIVACY_RESTRICTED"

/** @type {Record<string, string>} */
export const DEFAULT_PRIVACY = Object.freeze(
  Object.fromEntries(PRIVACY_KEYS.map(key => [key, "everyone"]))
)

/**
 * @param {unknown} value
 * @returns {value is string}
 */
export function isPrivacyAudience(value) {
  return typeof value === "string" && PRIVACY_AUDIENCES.includes(value)
}

/**
 * Normalize a stored or partial privacy object to a full settings map.
 * @param {unknown} raw
 */
export function normalizePrivacy(raw) {
  /** @type {Record<string, string>} */
  const out = { ...DEFAULT_PRIVACY }
  if (!raw || typeof raw !== "object") return out
  for (const key of PRIVACY_KEYS) {
    const value = /** @type {Record<string, unknown>} */ (raw)[key]
    if (isPrivacyAudience(value)) out[key] = value
  }
  return out
}

/**
 * Validate a partial privacy PATCH body. Throws 400 on bad keys/values.
 * @param {unknown} body
 * @returns {Record<string, string>}
 */
export function parsePrivacyPatch(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw httpError(400, "Privacy settings must be an object")
  }

  const input = /** @type {Record<string, unknown>} */ (body)
  /** @type {Record<string, string>} */
  const patch = {}
  let touched = false

  for (const [key, value] of Object.entries(input)) {
    if (!PRIVACY_KEYS.includes(key)) {
      throw httpError(400, `Unknown privacy setting: ${key}`)
    }
    if (!isPrivacyAudience(value)) {
      throw httpError(400, `Invalid audience for ${key}`)
    }
    patch[key] = value
    touched = true
  }

  if (!touched) {
    throw httpError(400, "No privacy settings to update")
  }

  return patch
}

/**
 * Sync check: does this audience allow the viewer given relationship flags?
 * @param {string} audience
 * @param {{ isSelf?: boolean, viewerFollowsOwner?: boolean }} ctx
 */
export function audienceAllows(audience, ctx = {}) {
  if (ctx.isSelf) return true
  const value = isPrivacyAudience(audience) ? audience : "everyone"
  if (value === "everyone") return true
  if (value === "only_me") return false
  // followers
  return Boolean(ctx.viewerFollowsOwner)
}

/**
 * @param {string|null|undefined} viewerId
 * @param {string} ownerId
 * @param {string} audience
 */
export async function canViewAs(viewerId, ownerId, audience) {
  if (!viewerId) return audienceAllows(audience, { isSelf: false, viewerFollowsOwner: false })
  if (String(viewerId) === String(ownerId)) return true

  const value = isPrivacyAudience(audience) ? audience : "everyone"
  if (value === "everyone") return true
  if (value === "only_me") return false

  const rel = await getRelationship(viewerId, ownerId)
  return Boolean(rel.isFollowing)
}

/**
 * @param {string} message
 */
export function privacyForbidden(message = "This is private") {
  const err = httpError(403, message)
  err.code = PRIVACY_RESTRICTED
  return err
}

/**
 * @param {string|null|undefined} viewerId
 * @param {string} ownerId
 * @param {string} audience
 * @param {string} [message]
 */
export async function assertPrivacyAllowed(viewerId, ownerId, audience, message = "This is private") {
  if (!(await canViewAs(viewerId, ownerId, audience))) {
    throw privacyForbidden(message)
  }
}

/**
 * Load normalized privacy for a user id.
 * @param {string} ownerId
 */
export async function getOwnerPrivacy(ownerId) {
  const user = await User.findById(ownerId).select("privacy").lean()
  return normalizePrivacy(user?.privacy)
}

/**
 * Effective permission flags for viewer → owner (for relationship API / FE mirrors).
 * @param {string} viewerId
 * @param {string} ownerId
 * @param {unknown} [privacyRaw]
 */
export async function getViewerPermissions(viewerId, ownerId, privacyRaw) {
  const privacy = normalizePrivacy(privacyRaw ?? (await getOwnerPrivacy(ownerId)))
  const isSelf = String(viewerId) === String(ownerId)
  let viewerFollowsOwner = false
  if (!isSelf) {
    const rel = await getRelationship(viewerId, ownerId)
    viewerFollowsOwner = Boolean(rel.isFollowing)
  }
  const ctx = { isSelf, viewerFollowsOwner }

  return {
    canSeeFriendsCount: audienceAllows(privacy.friendsCount, ctx),
    canSeeFriendsList: audienceAllows(privacy.friendsList, ctx),
    canSeeFollowersCount: audienceAllows(privacy.followersCount, ctx),
    canSeeFollowersList: audienceAllows(privacy.followersList, ctx),
    canSeeFollowingCount: audienceAllows(privacy.followingCount, ctx),
    canSeeFollowingList: audienceAllows(privacy.followingList, ctx),
    canSeeLastSeen: audienceAllows(privacy.lastSeen, ctx),
    canMessage: audienceAllows(privacy.whoCanMessage, ctx),
    canComment: audienceAllows(privacy.whoCanComment, ctx),
    canMention: audienceAllows(privacy.whoCanMention, ctx),
  }
}

/**
 * Apply count visibility onto a public user DTO.
 * @param {object} publicUser
 * @param {{ friendCount: number, followerCount: number, followingCount: number }} counts
 * @param {Record<string, string>} privacy
 * @param {{ isSelf: boolean, viewerFollowsOwner: boolean }} ctx
 */
export function applyGraphCountPrivacy(publicUser, counts, privacy, ctx) {
  const apply = (countKey, hiddenKey, audienceKey) => {
    if (audienceAllows(privacy[audienceKey], ctx)) {
      publicUser[countKey] = counts[countKey]
      publicUser[hiddenKey] = false
    } else {
      publicUser[countKey] = null
      publicUser[hiddenKey] = true
    }
  }

  apply("friendCount", "friendsCountHidden", "friendsCount")
  apply("followerCount", "followersCountHidden", "followersCount")
  apply("followingCount", "followingCountHidden", "followingCount")
  return publicUser
}

/**
 * Batch: which of `ownerIds` allow this actor to mention them?
 * @param {string} actorId
 * @param {string[]} ownerIds
 * @returns {Promise<Set<string>>}
 */
export async function filterMentionableOwnerIds(actorId, ownerIds) {
  const ids = [...new Set((ownerIds || []).map(String).filter(Boolean))]
  const allowed = new Set()
  if (ids.length === 0) return allowed

  const owners = await User.find({ _id: { $in: ids } })
    .select("_id privacy")
    .lean()

  const me = await User.findById(actorId).select("following").lean()
  const followingSet = new Set((me?.following || []).map(id => String(id)))

  for (const owner of owners) {
    const id = String(owner._id)
    const privacy = normalizePrivacy(owner.privacy)
    const ctx = {
      isSelf: id === String(actorId),
      viewerFollowsOwner: followingSet.has(id),
    }
    if (audienceAllows(privacy.whoCanMention, ctx)) {
      allowed.add(id)
    }
  }

  return allowed
}
