"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { OpenInNew, Restore, Search as SearchIcon } from "@mui/icons-material"
import {
  Box,
  CircularProgress,
  IconButton,
  InputAdornment,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material"
import { useRouter } from "next/navigation"

import EmptyState from "@/components/EmptyState"
import UserImage from "@/components/UserImage"
import AdminConfirmDialog from "@/features/admin/AdminConfirmDialog"
import {
  fetchAdminUsers,
  fetchTakenDownComments,
  fetchTakenDownPosts,
  restoreAdminComment,
  restoreAdminPost,
} from "@/features/admin/api"
import type { AdminTakenDownComment, AdminTakenDownPost, AdminUserRow } from "@/features/admin/types"
import { api } from "@/lib/api"
import { getErrorMessage } from "@/lib/errors"
import { formatCompactTime } from "@/lib/time"
import { useToast } from "@/providers/ToastProvider"
import type { User } from "@/types/models"

type TabKey = "posts" | "comments" | "users"

const AdminTakenDownPage = () => {
  const theme = useTheme()
  const router = useRouter()
  const { success, error: toastError } = useToast()

  const [tab, setTab] = useState<TabKey>("posts")
  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")

  const [posts, setPosts] = useState<AdminTakenDownPost[]>([])
  const [comments, setComments] = useState<AdminTakenDownComment[]>([])
  const [users, setUsers] = useState<AdminUserRow[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [restoreTarget, setRestoreTarget] = useState<
    | { kind: "post"; row: AdminTakenDownPost }
    | { kind: "comment"; row: AdminTakenDownComment }
    | { kind: "user"; row: AdminUserRow }
    | null
  >(null)
  const [busy, setBusy] = useState(false)
  const loadingMoreRef = useRef(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      if (tab === "posts") {
        const data = await fetchTakenDownPosts({ q, page: 1, limit: 20 })
        setPosts(data.posts)
        setPage(data.page)
        setHasMore(data.hasMore)
      } else if (tab === "comments") {
        const data = await fetchTakenDownComments({ q, page: 1, limit: 20 })
        setComments(data.comments)
        setPage(data.page)
        setHasMore(data.hasMore)
      } else {
        const data = await fetchAdminUsers({
          q,
          status: "deactivated",
          sort: "createdAt",
          order: "desc",
          page: 1,
          limit: 20,
        })
        setUsers(data.users)
        setPage(data.page)
        setHasMore(data.hasMore)
      }
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load taken-down items"))
      setPosts([])
      setComments([])
      setUsers([])
      setHasMore(false)
    } finally {
      setLoading(false)
    }
  }, [tab, q, toastError])

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || loadingMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    try {
      if (tab === "posts") {
        const data = await fetchTakenDownPosts({ q, page: page + 1, limit: 20 })
        setPosts(prev => [...prev, ...data.posts])
        setPage(data.page)
        setHasMore(data.hasMore)
      } else if (tab === "comments") {
        const data = await fetchTakenDownComments({ q, page: page + 1, limit: 20 })
        setComments(prev => [...prev, ...data.comments])
        setPage(data.page)
        setHasMore(data.hasMore)
      } else {
        const data = await fetchAdminUsers({
          q,
          status: "deactivated",
          sort: "createdAt",
          order: "desc",
          page: page + 1,
          limit: 20,
        })
        setUsers(prev => [...prev, ...data.users])
        setPage(data.page)
        setHasMore(data.hasMore)
      }
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load more"))
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }, [hasMore, loading, page, tab, q, toastError])

  useEffect(() => {
    const boot = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(boot)
  }, [load])

  useEffect(() => {
    const t = window.setTimeout(() => setQ(qInput.trim()), 300)
    return () => window.clearTimeout(t)
  }, [qInput])

  useEffect(() => {
    if (!hasMore || loading) return
    const el = sentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) void loadMore()
      },
      { root: null, rootMargin: "200px 0px", threshold: 0 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loading, posts.length, comments.length, users.length, loadMore])

  const confirmRestore = async () => {
    if (!restoreTarget) return
    setBusy(true)
    try {
      if (restoreTarget.kind === "post") {
        await restoreAdminPost(restoreTarget.row._id)
        setPosts(prev => prev.filter(p => p._id !== restoreTarget.row._id))
        success("Post restored")
      } else if (restoreTarget.kind === "comment") {
        await restoreAdminComment(restoreTarget.row.postId, restoreTarget.row._id)
        setComments(prev => prev.filter(c => c._id !== restoreTarget.row._id))
        success("Comment restored")
      } else {
        await api.post<{ message: string; user: User }>(`/users/${restoreTarget.row._id}/reactivate`)
        setUsers(prev => prev.filter(u => u._id !== restoreTarget.row._id))
        success("User reactivated")
      }
      setRestoreTarget(null)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not restore"))
    } finally {
      setBusy(false)
    }
  }

  const empty =
    (tab === "posts" && posts.length === 0) ||
    (tab === "comments" && comments.length === 0) ||
    (tab === "users" && users.length === 0)

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Taken down
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 2, lineHeight: 1.5 }}>
        Content and accounts hidden by admins. Use this list when someone asks to reverse a moderation
        decision. Member self-deletes do not appear here.
      </Typography>

      <Tabs
        value={tab}
        onChange={(_, value: TabKey) => {
          setTab(value)
          setPage(1)
        }}
        sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
      >
        <Tab value="posts" label="Posts" sx={{ textTransform: "none", fontWeight: 600 }} />
        <Tab value="comments" label="Comments" sx={{ textTransform: "none", fontWeight: 600 }} />
        <Tab value="users" label="Users" sx={{ textTransform: "none", fontWeight: 600 }} />
      </Tabs>

      <TextField
        size="small"
        value={qInput}
        onChange={e => setQInput(e.target.value)}
        placeholder={
          tab === "users" ? "Search name or email" : tab === "comments" ? "Search comment text" : "Search post text"
        }
        aria-label="Search taken down"
        sx={{ mb: 2, minWidth: { xs: "100%", sm: 280 }, maxWidth: 420 }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
      />

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }} role="status">
          <CircularProgress size={32} />
        </Box>
      ) : empty ? (
        <EmptyState
          title="Nothing taken down"
          description={
            tab === "users"
              ? "No deactivated accounts right now."
              : "No admin-hidden items in this tab."
          }
        />
      ) : (
        <>
          <Box
            sx={{
              borderRadius: 1,
              border: `1px solid ${theme.palette.divider}`,
              bgcolor: "background.alt",
              overflow: "hidden",
            }}
          >
            {tab === "posts"
              ? posts.map((row, index) => {
                  const name = row.user
                    ? `${row.user.firstName} ${row.user.lastName}`
                    : "Unknown"
                  return (
                    <Box
                      key={row._id}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1.5,
                        px: 1.5,
                        py: 1.25,
                        borderTop: index === 0 ? "none" : `1px solid ${theme.palette.divider}`,
                      }}
                    >
                      <UserImage
                        image={row.user?.picturePath || ""}
                        name={name}
                        size="40px"
                        bgColor={row.user?.avatarColor}
                      />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 600 }} noWrap>
                          {name}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }} noWrap>
                          {row.description || "(Image post)"}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          Hidden {row.hiddenAt ? formatCompactTime(row.hiddenAt) : ""}
                          {row.hideReason ? ` · ${row.hideReason}` : ""}
                        </Typography>
                      </Box>
                      <Tooltip title="Open post">
                        <IconButton size="small" onClick={() => router.push(`/post/${row._id}`)}>
                          <OpenInNew fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Restore post">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => setRestoreTarget({ kind: "post", row })}
                        >
                          <Restore fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  )
                })
              : null}

            {tab === "comments"
              ? comments.map((row, index) => {
                  const name = row.user
                    ? `${row.user.firstName} ${row.user.lastName}`
                    : "Unknown"
                  return (
                    <Box
                      key={`${row.postId}-${row._id}`}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1.5,
                        px: 1.5,
                        py: 1.25,
                        borderTop: index === 0 ? "none" : `1px solid ${theme.palette.divider}`,
                      }}
                    >
                      <UserImage
                        image={row.user?.picturePath || ""}
                        name={name}
                        size="40px"
                        bgColor={row.user?.avatarColor}
                      />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 600 }} noWrap>
                          {name}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }} noWrap>
                          {row.text}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          On: {row.postDescription || "(post)"}
                          {row.postHidden ? " · post also hidden" : ""}
                          {row.hiddenAt ? ` · ${formatCompactTime(row.hiddenAt)}` : ""}
                        </Typography>
                      </Box>
                      <Tooltip title="Open post">
                        <IconButton size="small" onClick={() => router.push(`/post/${row.postId}`)}>
                          <OpenInNew fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Restore comment">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => setRestoreTarget({ kind: "comment", row })}
                        >
                          <Restore fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  )
                })
              : null}

            {tab === "users"
              ? users.map((row, index) => {
                  const name = `${row.firstName} ${row.lastName}`
                  return (
                    <Box
                      key={row._id}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1.5,
                        px: 1.5,
                        py: 1.25,
                        borderTop: index === 0 ? "none" : `1px solid ${theme.palette.divider}`,
                      }}
                    >
                      <UserImage
                        image={row.picturePath || ""}
                        name={name}
                        size="40px"
                        bgColor={row.avatarColor}
                      />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 600 }} noWrap>
                          {name}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }} noWrap>
                          {row.email}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          Deactivated
                          {row.deactivatedAt ? ` · ${formatCompactTime(row.deactivatedAt)}` : ""}
                        </Typography>
                      </Box>
                      <Tooltip title="Open profile">
                        <IconButton size="small" onClick={() => router.push(`/profile/${row._id}`)}>
                          <OpenInNew fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Reactivate">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => setRestoreTarget({ kind: "user", row })}
                        >
                          <Restore fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  )
                })
              : null}
          </Box>

          {hasMore ? (
            <Box
              ref={sentinelRef}
              role="status"
              sx={{ display: "flex", justifyContent: "center", py: 2 }}
            >
              {loadingMore ? <CircularProgress size={24} /> : null}
            </Box>
          ) : null}
        </>
      )}

      <AdminConfirmDialog
        open={Boolean(restoreTarget)}
        title={
          restoreTarget?.kind === "user"
            ? "Reactivate user?"
            : restoreTarget?.kind === "comment"
              ? "Restore comment?"
              : "Restore post?"
        }
        description={
          restoreTarget?.kind === "user"
            ? "They will be able to log in again."
            : "It will be visible to members again."
        }
        confirmLabel={restoreTarget?.kind === "user" ? "Reactivate" : "Restore"}
        confirmColor="primary"
        busy={busy}
        onClose={() => !busy && setRestoreTarget(null)}
        onConfirm={() => void confirmRestore()}
      />
    </Box>
  )
}

export default AdminTakenDownPage
