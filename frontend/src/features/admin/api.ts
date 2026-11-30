import { api } from "@/lib/api"
import type { ReportReason } from "@/lib/reportContent"

import type {
  AdminMediaKind,
  AdminMediaResponse,
  AdminMediaStatus,
  AdminPostOrder,
  AdminPostSort,
  AdminPostsResponse,
  AdminReportResolutionAction,
  AdminReportRow,
  AdminReportsResponse,
  AdminReportStatus,
  AdminReportTargetType,
  AdminSummary,
  AdminTakenDownComment,
  AdminTakenDownPost,
  AdminUserOrder,
  AdminUserSort,
  AdminUsersResponse,
  AdminUserStatusFilter,
} from "./types"

export async function fetchAdminSummary(): Promise<AdminSummary> {
  const { data } = await api.get<AdminSummary>("/admin/summary")
  return data
}

export async function fetchAdminUsers(params: {
  q?: string
  status?: AdminUserStatusFilter
  sort?: AdminUserSort
  order?: AdminUserOrder
  page?: number
  limit?: number
}): Promise<AdminUsersResponse> {
  const { data } = await api.get<AdminUsersResponse>("/admin/users", {
    params: {
      q: params.q || undefined,
      status: params.status && params.status !== "all" ? params.status : undefined,
      sort: params.sort || undefined,
      order: params.order || undefined,
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    },
  })
  return data
}

export async function fetchAdminPosts(params: {
  q?: string
  sort?: AdminPostSort
  order?: AdminPostOrder
  page?: number
  limit?: number
}): Promise<AdminPostsResponse> {
  const { data } = await api.get<AdminPostsResponse>("/admin/posts", {
    params: {
      q: params.q || undefined,
      sort: params.sort || undefined,
      order: params.order || undefined,
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    },
  })
  return data
}

export async function fetchAdminMedia(params: {
  kind: AdminMediaKind
  status?: AdminMediaStatus
  page?: number
  limit?: number
}): Promise<AdminMediaResponse> {
  const { data } = await api.get<AdminMediaResponse>("/admin/media", {
    params: {
      kind: params.kind,
      status: params.status ?? "visible",
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    },
  })
  return data
}

export async function fetchAdminReports(params: {
  status?: AdminReportStatus | "all"
  targetType?: AdminReportTargetType | "all"
  reason?: ReportReason | "all"
  q?: string
  page?: number
  limit?: number
}): Promise<AdminReportsResponse> {
  const { data } = await api.get<AdminReportsResponse>("/admin/reports", {
    params: {
      // Always send status: omitting it makes the API default to "open", which breaks "All".
      status: params.status ?? "open",
      targetType: params.targetType && params.targetType !== "all" ? params.targetType : undefined,
      reason: params.reason && params.reason !== "all" ? params.reason : undefined,
      q: params.q || undefined,
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    },
  })
  return data
}

export async function fetchAdminReport(id: string): Promise<AdminReportRow> {
  const { data } = await api.get<{ report: AdminReportRow }>(`/admin/reports/${id}`)
  return data.report
}

export async function resolveAdminReport(
  id: string,
  body: { action: AdminReportResolutionAction; moderatorNote?: string }
): Promise<AdminReportRow> {
  const { data } = await api.patch<{ report: AdminReportRow }>(`/admin/reports/${id}`, body)
  return data.report
}

export async function fetchTakenDownPosts(params: {
  q?: string
  page?: number
  limit?: number
}): Promise<{ posts: AdminTakenDownPost[]; page: number; hasMore: boolean }> {
  const { data } = await api.get<{ posts: AdminTakenDownPost[]; page: number; hasMore: boolean }>(
    "/admin/taken-down/posts",
    {
      params: {
        q: params.q || undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    }
  )
  return data
}

export async function fetchTakenDownComments(params: {
  q?: string
  page?: number
  limit?: number
}): Promise<{ comments: AdminTakenDownComment[]; page: number; hasMore: boolean }> {
  const { data } = await api.get<{
    comments: AdminTakenDownComment[]
    page: number
    hasMore: boolean
  }>("/admin/taken-down/comments", {
    params: {
      q: params.q || undefined,
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    },
  })
  return data
}

export async function restoreAdminPost(postId: string): Promise<void> {
  await api.post(`/admin/posts/${postId}/restore`)
}

export async function restoreAdminComment(postId: string, commentId: string): Promise<void> {
  await api.post(`/admin/posts/${postId}/comments/${commentId}/restore`)
}
