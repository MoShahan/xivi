import * as yup from "yup"

export const PRIVACY_AUDIENCES = ["everyone", "followers", "only_me"] as const

export type PrivacyAudience = (typeof PRIVACY_AUDIENCES)[number]

export const PRIVACY_KEYS = [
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
] as const

export type PrivacyKey = (typeof PRIVACY_KEYS)[number]

export type PrivacySettings = Record<PrivacyKey, PrivacyAudience>

export const DEFAULT_PRIVACY: PrivacySettings = {
  friendsCount: "everyone",
  friendsList: "everyone",
  followersCount: "everyone",
  followersList: "everyone",
  followingCount: "everyone",
  followingList: "everyone",
  lastSeen: "everyone",
  whoCanMessage: "everyone",
  whoCanComment: "everyone",
  whoCanMention: "everyone",
}

export const PRIVACY_AUDIENCE_LABELS: Record<PrivacyAudience, string> = {
  everyone: "Everyone",
  followers: "People who follow me",
  only_me: "No one",
}

export function normalizePrivacy(raw: unknown): PrivacySettings {
  const out: PrivacySettings = { ...DEFAULT_PRIVACY }
  if (!raw || typeof raw !== "object") return out
  const obj = raw as Record<string, unknown>
  for (const key of PRIVACY_KEYS) {
    const value = obj[key]
    if (typeof value === "string" && (PRIVACY_AUDIENCES as readonly string[]).includes(value)) {
      out[key] = value as PrivacyAudience
    }
  }
  return out
}

const audienceSchema = yup
  .string()
  .oneOf([...PRIVACY_AUDIENCES], "Choose a valid audience")
  .required()

export const privacySettingsSchema = yup.object({
  friendsCount: audienceSchema,
  friendsList: audienceSchema,
  followersCount: audienceSchema,
  followersList: audienceSchema,
  followingCount: audienceSchema,
  followingList: audienceSchema,
  lastSeen: audienceSchema,
  whoCanMessage: audienceSchema,
  whoCanComment: audienceSchema,
  whoCanMention: audienceSchema,
})
