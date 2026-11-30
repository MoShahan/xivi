import axios from "axios"

import type { ApiErrorBody } from "@/types/models"

/** Extract a user-facing message from an unknown thrown value (axios or Error). */
export function getErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiErrorBody | undefined
    return data?.msg || data?.error || error.message || fallback
  }
  if (error instanceof Error) {
    return error.message || fallback
  }
  return fallback
}

/** Stable API error code when present (e.g. PRIVACY_RESTRICTED). */
export function getErrorCode(error: unknown): string | undefined {
  if (!axios.isAxiosError(error)) return undefined
  const data = error.response?.data as (ApiErrorBody & { code?: string }) | undefined
  return typeof data?.code === "string" ? data.code : undefined
}

export function isPrivacyRestrictedError(error: unknown): boolean {
  if (getErrorCode(error) === "PRIVACY_RESTRICTED") return true
  return axios.isAxiosError(error) && error.response?.status === 403
}
