"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  HowToReg,
  OpenInNew,
  PersonOff,
  Search as SearchIcon,
} from "@mui/icons-material"
import {
  Box,
  Chip,
  CircularProgress,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material"
import { useRouter } from "next/navigation"

import { useAppSelector } from "@/app/hooks"
import EmptyState from "@/components/EmptyState"
import UserImage from "@/components/UserImage"
import AdminConfirmDialog from "@/features/admin/AdminConfirmDialog"
import { fetchAdminUsers } from "@/features/admin/api"
import {
  type AdminUserRow,
  type AdminUserSortOption,
  type AdminUserStatusFilter,
  parseAdminUserSortOption,
} from "@/features/admin/types"
import { api } from "@/lib/api"
import { getErrorMessage } from "@/lib/errors"
import { useToast } from "@/providers/ToastProvider"

const UNDO_MS = 5000

const AdminUsersPage = () => {
  const theme = useTheme()
  const router = useRouter()
  const me = useAppSelector(state => state.user)
  const { success, error: toastError } = useToast()

  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")
  const [status, setStatus] = useState<AdminUserStatusFilter>("all")
  const [sortOption, setSortOption] = useState<AdminUserSortOption>("createdAt_desc")
  const [users, setUsers] = useState<AdminUserRow[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deactivateTarget, setDeactivateTarget] = useState<AdminUserRow | null>(null)
  const loadingMoreRef = useRef(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const pendingDeactivateRef = useRef<{
    userId: string
    timer: number
    snapshot: AdminUserRow
  } | null>(null)

  const clearPendingDeactivate = useCallback(() => {
    if (pendingDeactivateRef.current) {
      window.clearTimeout(pendingDeactivateRef.current.timer)
      pendingDeactivateRef.current = null
    }
  }, [])

  useEffect(() => () => clearPendingDeactivate(), [clearPendingDeactivate])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { sort, order } = parseAdminUserSortOption(sortOption)
      const data = await fetchAdminUsers({
        q,
        status,
        sort,
        order,
        page: 1,
        limit: 20,
      })
      setUsers(data.users)
      setPage(data.page)
      setHasMore(data.hasMore)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load users"))
      setUsers([])
      setHasMore(false)
    } finally {
      setLoading(false)
    }
  }, [q, status, sortOption, toastError])

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || loadingMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    try {
      const { sort, order } = parseAdminUserSortOption(sortOption)
      const data = await fetchAdminUsers({
        q,
        status,
        sort,
        order,
        page: page + 1,
        limit: 20,
      })
      setUsers(prev => [...prev, ...data.users])
      setPage(data.page)
      setHasMore(data.hasMore)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load more users"))
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }, [hasMore, loading, page, q, status, sortOption, toastError])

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
        if (entries.some(entry => entry.isIntersecting)) {
          void loadMore()
        }
      },
      { root: null, rootMargin: "200px 0px", threshold: 0 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loading, users.length, loadMore])

  const scheduleDeactivate = (row: AdminUserRow) => {
    const snapshot: AdminUserRow = { ...row }
    clearPendingDeactivate()

    setUsers(prev =>
      prev.map(u =>
        u._id === row._id
          ? { ...u, isActive: false, deactivatedAt: new Date().toISOString() }
          : u
      )
    )

    const timer = window.setTimeout(() => {
      pendingDeactivateRef.current = null
      void (async () => {
        try {
          await api.post(`/users/${row._id}/deactivate`)
        } catch (err: unknown) {
          setUsers(prev => prev.map(u => (u._id === row._id ? snapshot : u)))
          toastError(getErrorMessage(err, "Could not deactivate user"))
        }
      })()
    }, UNDO_MS)

    pendingDeactivateRef.current = { userId: row._id, timer, snapshot }

    success(`${row.firstName} ${row.lastName} deactivated`, {
      duration: UNDO_MS,
      actionLabel: "Undo",
      onAction: () => {
        if (pendingDeactivateRef.current?.userId !== row._id) return
        window.clearTimeout(pendingDeactivateRef.current.timer)
        pendingDeactivateRef.current = null
        setUsers(prev => prev.map(u => (u._id === row._id ? snapshot : u)))
      },
    })
  }

  const reactivateUser = async (row: AdminUserRow) => {
    setBusyId(row._id)
    try {
      const { data } = await api.post<{ message: string; user: { isActive?: boolean } }>(
        `/users/${row._id}/reactivate`
      )
      const nextActive = data.user?.isActive !== false
      setUsers(prev =>
        prev.map(u =>
          u._id === row._id
            ? {
                ...u,
                isActive: nextActive,
                deactivatedAt: nextActive ? null : new Date().toISOString(),
              }
            : u
        )
      )
      success("User reactivated")
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not reactivate user"))
    } finally {
      setBusyId(null)
    }
  }

  const onStatusAction = (row: AdminUserRow) => {
    if (row.role === "admin") return
    if (me?._id && String(me._id) === String(row._id)) return
    if (row.isActive) {
      setDeactivateTarget(row)
      return
    }
    void reactivateUser(row)
  }

  const formatJoined = (iso?: string) => {
    if (!iso) return ""
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ""
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
  }

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Users
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 2, lineHeight: 1.5 }}>
        Search accounts, filter by status, and deactivate or reactivate members.
      </Typography>

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: 1.25,
          mb: 2,
          alignItems: "center",
        }}
      >
        <TextField
          size="small"
          value={qInput}
          onChange={e => setQInput(e.target.value)}
          placeholder="Search name or email"
          aria-label="Search users"
          sx={{ minWidth: { xs: "100%", sm: 260 }, flex: { sm: "1 1 240px" } }}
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
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel id="admin-user-status-label">Status</InputLabel>
          <Select
            labelId="admin-user-status-label"
            label="Status"
            value={status}
            onChange={e => setStatus(e.target.value as AdminUserStatusFilter)}
          >
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="deactivated">Deactivated</MenuItem>
            <MenuItem value="admin">Admins</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel id="admin-user-sort-label">Sort</InputLabel>
          <Select
            labelId="admin-user-sort-label"
            label="Sort"
            value={sortOption}
            onChange={e => setSortOption(e.target.value as AdminUserSortOption)}
          >
            <MenuItem value="createdAt_desc">Newest first</MenuItem>
            <MenuItem value="createdAt_asc">Oldest first</MenuItem>
            <MenuItem value="name_asc">Name A-Z</MenuItem>
            <MenuItem value="name_desc">Name Z-A</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }} role="status">
          <CircularProgress size={32} />
        </Box>
      ) : users.length === 0 ? (
        <EmptyState title="No users found" description="Try a different search or status filter." />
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
            {users.map((row, index) => {
              const name = `${row.firstName} ${row.lastName}`
              const canModerate = row.role !== "admin" && String(me?._id) !== String(row._id)
              const joined = formatJoined(row.createdAt)
              return (
                <Box
                  key={row._id}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: { xs: 1.25, sm: 1.75 },
                    px: { xs: 1.25, sm: 1.75 },
                    py: 1.25,
                    borderTop: index === 0 ? "none" : `1px solid ${theme.palette.divider}`,
                    transition: "background-color 120ms ease",
                    "&:hover": {
                      bgcolor: theme.palette.mode === "dark" ? "action.hover" : "background.default",
                    },
                  }}
                >
                  <UserImage
                    image={row.picturePath}
                    name={name}
                    size="40px"
                    bgColor={row.avatarColor}
                  />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                      <Typography sx={{ fontWeight: 600, fontSize: "0.95rem" }} noWrap>
                        {name}
                      </Typography>
                      {row.role === "admin" ? (
                        <Chip
                          size="small"
                          label="Admin"
                          color="primary"
                          variant="outlined"
                          sx={{ height: 22, borderRadius: 0.75, "& .MuiChip-label": { px: 0.75 } }}
                        />
                      ) : null}
                      {!row.isActive ? (
                        <Chip
                          size="small"
                          label="Deactivated"
                          variant="outlined"
                          sx={{
                            height: 22,
                            borderRadius: 0.75,
                            color: "text.secondary",
                            borderColor: "divider",
                            "& .MuiChip-label": { px: 0.75 },
                          }}
                        />
                      ) : null}
                    </Box>
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.15 }} noWrap>
                      {row.email}
                      {joined ? ` - Joined ${joined}` : ""}
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.25, flexShrink: 0 }}>
                    <Tooltip title="Open profile">
                      <IconButton
                        aria-label={`Open profile for ${name}`}
                        onClick={() => router.push(`/profile/${row._id}`)}
                        size="small"
                      >
                        <OpenInNew fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {canModerate ? (
                      <Tooltip title={row.isActive ? "Deactivate user" : "Reactivate user"}>
                        <span>
                          <IconButton
                            aria-label={row.isActive ? `Deactivate ${name}` : `Reactivate ${name}`}
                            onClick={() => onStatusAction(row)}
                            disabled={busyId === row._id}
                            size="small"
                            color={row.isActive ? "error" : "primary"}
                          >
                            {busyId === row._id ? (
                              <CircularProgress size={18} />
                            ) : row.isActive ? (
                              <PersonOff fontSize="small" />
                            ) : (
                              <HowToReg fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                    ) : null}
                  </Box>
                </Box>
              )
            })}
          </Box>

          {hasMore ? (
            <Box
              ref={sentinelRef}
              role="status"
              aria-live="polite"
              sx={{ display: "flex", justifyContent: "center", py: 2 }}
            >
              {loadingMore ? <CircularProgress size={24} /> : null}
            </Box>
          ) : null}
        </>
      )}

      <AdminConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate user?"
        description={
          deactivateTarget
            ? `${deactivateTarget.firstName} ${deactivateTarget.lastName} will not be able to sign in. You can undo this from the toast for a few seconds.`
            : ""
        }
        confirmLabel="Deactivate"
        confirmColor="error"
        onClose={() => setDeactivateTarget(null)}
        onConfirm={() => {
          if (!deactivateTarget) return
          const target = deactivateTarget
          setDeactivateTarget(null)
          scheduleDeactivate(target)
        }}
      />
    </Box>
  )
}

export default AdminUsersPage
