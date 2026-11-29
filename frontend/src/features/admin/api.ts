import { api } from "@/lib/api"

import type {
  AdminPostOrder,
  AdminPostSort,
  AdminPostsResponse,
  AdminSummary,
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
