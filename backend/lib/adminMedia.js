export const MEDIA_KINDS = ["image", "video", "gif", "audio"]

export const MEDIA_STATUSES = ["visible", "hidden", "all"]

/**
 * @param {unknown} raw
 * @returns {"image" | "video" | "gif" | "audio" | null}
 */
export function parseMediaKind(raw) {
  if (typeof raw !== "string") return null
  const kind = raw.trim().toLowerCase()
  return MEDIA_KINDS.includes(kind) ? kind : null
}

/**
 * @param {unknown} raw
 * @returns {"visible" | "hidden" | "all"}
 */
export function parseMediaStatus(raw) {
  if (typeof raw !== "string") return "visible"
  const status = raw.trim().toLowerCase()
  return MEDIA_STATUSES.includes(status) ? status : "visible"
}

/** True when a post has a usable media URL (today: ImageKit image). */
export function hasPostMediaUrl(url) {
  return typeof url === "string" && url.trim().length > 0
}
