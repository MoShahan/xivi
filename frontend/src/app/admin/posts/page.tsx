"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { OpenInNew, Search as SearchIcon, VisibilityOffOutlined } from "@mui/icons-material"
import {
  Box,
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

import EmptyState from "@/components/EmptyState"
import UserImage from "@/components/UserImage"
import AdminConfirmDialog from "@/features/admin/AdminConfirmDialog"
import { fetchAdminPosts } from "@/features/admin/api"
import {
  type AdminPostRow,
  type AdminPostSortOption,
  parseAdminPostSortOption,
} from "@/features/admin/types"
import { api, mediaUrl } from "@/lib/api"
import { getErrorMessage } from "@/lib/errors"
import { useToast } from "@/providers/ToastProvider"

const AdminPostsPage = () => {
  const theme = useTheme()
  const router = useRouter()
  const { success, error: toastError } = useToast()

  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")
  const [sortOption, setSortOption] = useState<AdminPostSortOption>("createdAt_desc")
  const [posts, setPosts] = useState<AdminPostRow[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<AdminPostRow | null>(null)
  const [hideBusy, setHideBusy] = useState(false)
  const loadingMoreRef = useRef(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { sort, order } = parseAdminPostSortOption(sortOption)
      const data = await fetchAdminPosts({
        q,
        sort,
        order,
        page: 1,
        limit: 20,
      })
      setPosts(data.posts)
      setPage(data.page)
      setHasMore(data.hasMore)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load posts"))
      setPosts([])
      setHasMore(false)
    } finally {
      setLoading(false)
    }
  }, [q, sortOption, toastError])

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || loadingMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    try {
      const { sort, order } = parseAdminPostSortOption(sortOption)
      const data = await fetchAdminPosts({
        q,
        sort,
        order,
        page: page + 1,
        limit: 20,
      })
      setPosts(prev => [...prev, ...data.posts])
      setPage(data.page)
      setHasMore(data.hasMore)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load more posts"))
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }, [hasMore, loading, page, q, sortOption, toastError])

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
  }, [hasMore, loading, posts.length, loadMore])

  const hidePost = async (row: AdminPostRow) => {
    setHideBusy(true)
    try {
      await api.delete(`/posts/${row._id}`)
      setPosts(prev => prev.filter(p => p._id !== row._id))
      setDeleteTarget(null)
      success("Post hidden - restore from Taken down")
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not hide post"))
    } finally {
      setHideBusy(false)
    }
  }

  const formatPosted = (iso?: string) => {
    if (!iso) return ""
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ""
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
  }

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Posts
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 2, lineHeight: 1.5 }}>
        Browse recent posts and hide content that violates community rules. Hidden posts stay in Taken
        down so you can restore them.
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
          placeholder="Search post text"
          aria-label="Search posts"
          sx={{ minWidth: { xs: "100%", sm: 280 }, flex: { sm: "1 1 240px" }, maxWidth: 420 }}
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
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel id="admin-post-sort-label">Sort</InputLabel>
          <Select
            labelId="admin-post-sort-label"
            label="Sort"
            value={sortOption}
            onChange={e => setSortOption(e.target.value as AdminPostSortOption)}
          >
            <MenuItem value="createdAt_desc">Newest first</MenuItem>
            <MenuItem value="createdAt_asc">Oldest first</MenuItem>
            <MenuItem value="likes_desc">Most likes</MenuItem>
            <MenuItem value="likes_asc">Least likes</MenuItem>
            <MenuItem value="comments_desc">Most comments</MenuItem>
            <MenuItem value="comments_asc">Least comments</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }} role="status">
          <CircularProgress size={32} />
        </Box>
      ) : posts.length === 0 ? (
        <EmptyState title="No posts found" description="Try a different search, or check back later." />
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
            {posts.map((row, index) => {
              const authorName = row.user
                ? `${row.user.firstName} ${row.user.lastName}`
                : "Unknown author"
              const thumb = mediaUrl(row.url)
              const posted = formatPosted(row.createdAt)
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
                    image={row.user?.picturePath || ""}
                    name={authorName}
                    size="40px"
                    bgColor={row.user?.avatarColor}
                  />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        flexWrap: "wrap",
                        mb: 0.35,
                      }}
                    >
                      <Typography sx={{ fontWeight: 600, fontSize: "0.95rem" }} noWrap>
                        {authorName}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {row.likeCount} likes - {row.commentCount} comments
                        {posted ? ` - ${posted}` : ""}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body2"
                      sx={{
                        color: theme.palette.neutral.dark,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                        lineHeight: 1.45,
                      }}
                    >
                      {row.description || (thumb ? "(Image post)" : "(Empty)")}
                    </Typography>
                  </Box>
                  {thumb ? (
                    <Box
                      component="img"
                      src={thumb}
                      alt=""
                      sx={{
                        width: 52,
                        height: 52,
                        borderRadius: 0.75,
                        objectFit: "cover",
                        flexShrink: 0,
                        bgcolor: "action.hover",
                        border: `1px solid ${theme.palette.divider}`,
                      }}
                    />
                  ) : null}
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 0.25,
                      flexShrink: 0,
                    }}
                  >
                    <Tooltip title="Open post">
                      <IconButton
                        aria-label="Open post"
                        size="small"
                        onClick={() => router.push(`/post/${row._id}`)}
                      >
                        <OpenInNew fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Hide post">
                      <span>
                        <IconButton
                          aria-label="Hide post"
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <VisibilityOffOutlined fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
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
        open={Boolean(deleteTarget)}
        title="Hide post?"
        description="The post will be hidden from members. You can restore it later from Admin → Taken down."
        confirmLabel="Hide"
        confirmColor="error"
        busy={hideBusy}
        onClose={() => !hideBusy && setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return
          void hidePost(deleteTarget)
        }}
      />
    </Box>
  )
}

export default AdminPostsPage
