"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  OpenInNew,
  Restore,
  VisibilityOffOutlined,
} from "@mui/icons-material"
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material"
import { useRouter } from "next/navigation"

import EmptyState from "@/components/EmptyState"
import UserImage from "@/components/UserImage"
import AdminConfirmDialog from "@/features/admin/AdminConfirmDialog"
import { fetchAdminMedia, restoreAdminPost } from "@/features/admin/api"
import type { AdminMediaItem, AdminMediaStatus } from "@/features/admin/types"
import { api, mediaUrl } from "@/lib/api"
import { getErrorMessage } from "@/lib/errors"
import { useToast } from "@/providers/ToastProvider"

const AdminMediaImagesPage = () => {
  const theme = useTheme()
  const router = useRouter()
  const { success, error: toastError } = useToast()

  const [status, setStatus] = useState<AdminMediaStatus>("visible")
  const [items, setItems] = useState<AdminMediaItem[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [preview, setPreview] = useState<AdminMediaItem | null>(null)
  const [confirmTarget, setConfirmTarget] = useState<
    | { action: "hide"; row: AdminMediaItem }
    | { action: "restore"; row: AdminMediaItem }
    | null
  >(null)
  const [busy, setBusy] = useState(false)
  const loadingMoreRef = useRef(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchAdminMedia({ kind: "image", status, page: 1, limit: 24 })
      setItems(data.items)
      setPage(data.page)
      setHasMore(data.hasMore)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load media"))
      setItems([])
      setHasMore(false)
    } finally {
      setLoading(false)
    }
  }, [status, toastError])

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || loadingMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    try {
      const data = await fetchAdminMedia({
        kind: "image",
        status,
        page: page + 1,
        limit: 24,
      })
      setItems(prev => [...prev, ...data.items])
      setPage(data.page)
      setHasMore(data.hasMore)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load more media"))
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }, [hasMore, loading, page, status, toastError])

  useEffect(() => {
    const boot = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(boot)
  }, [load])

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
      { root: null, rootMargin: "240px 0px", threshold: 0 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loading, items.length, loadMore])

  const removeFromListIfFiltered = (row: AdminMediaItem, nextHidden: boolean) => {
    if (status === "all") {
      setItems(prev =>
        prev.map(item =>
          item._id === row._id ? { ...item, isHiddenByAdmin: nextHidden } : item
        )
      )
      return
    }
    if (status === "visible" && nextHidden) {
      setItems(prev => prev.filter(item => item._id !== row._id))
    } else if (status === "hidden" && !nextHidden) {
      setItems(prev => prev.filter(item => item._id !== row._id))
    } else {
      setItems(prev =>
        prev.map(item =>
          item._id === row._id ? { ...item, isHiddenByAdmin: nextHidden } : item
        )
      )
    }
  }

  const hidePost = async (row: AdminMediaItem) => {
    setBusy(true)
    try {
      await api.delete(`/posts/${row._id}`)
      removeFromListIfFiltered(row, true)
      if (preview?._id === row._id) setPreview(null)
      setConfirmTarget(null)
      success("Image post hidden - restore from Taken down or Hidden filter")
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not hide post"))
    } finally {
      setBusy(false)
    }
  }

  const restorePost = async (row: AdminMediaItem) => {
    setBusy(true)
    try {
      await restoreAdminPost(row._id)
      removeFromListIfFiltered(row, false)
      if (preview?._id === row._id) {
        setPreview({ ...row, isHiddenByAdmin: false })
      }
      setConfirmTarget(null)
      success("Post restored")
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not restore post"))
    } finally {
      setBusy(false)
    }
  }

  const formatPosted = (iso?: string) => {
    if (!iso) return ""
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ""
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
  }

  const renderTile = (row: AdminMediaItem) => {
    const authorName = row.user ? `${row.user.firstName} ${row.user.lastName}` : "Unknown author"
    const thumb = mediaUrl(row.url)
    const posted = formatPosted(row.createdAt)

    return (
      <Box
        key={row._id}
        sx={{
          borderRadius: 1.5,
          border: `1px solid ${theme.palette.divider}`,
          bgcolor: "background.alt",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Box
          component="button"
          type="button"
          onClick={() => setPreview(row)}
          aria-label={`Preview image by ${authorName}`}
          sx={{
            display: "block",
            width: "100%",
            p: 0,
            border: "none",
            cursor: "pointer",
            bgcolor: "action.hover",
            aspectRatio: "1 / 1",
            overflow: "hidden",
          }}
        >
          {thumb ? (
            <Box
              component="img"
              src={thumb}
              alt=""
              sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          ) : (
            <Box
              sx={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Typography variant="caption" color="text.secondary">
                No image
              </Typography>
            </Box>
          )}
        </Box>

        <Box sx={{ p: 1.25, display: "flex", flexDirection: "column", gap: 0.75, flex: 1 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
            <UserImage
              image={row.user?.picturePath || ""}
              name={authorName}
              size="28px"
              bgColor={row.user?.avatarColor}
            />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography sx={{ fontWeight: 600, fontSize: "0.85rem" }} noWrap>
                {authorName}
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
                {posted}
                {row.isHiddenByAdmin ? " - Hidden" : ""}
              </Typography>
            </Box>
          </Box>
          {row.description ? (
            <Typography
              variant="body2"
              sx={{
                color: theme.palette.neutral.dark,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
                lineHeight: 1.4,
                fontSize: "0.8rem",
              }}
            >
              {row.description}
            </Typography>
          ) : null}
          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.25, mt: "auto" }}>
            <Tooltip title="Open post">
              <IconButton
                aria-label="Open post"
                size="small"
                onClick={() => router.push(`/post/${row._id}`)}
              >
                <OpenInNew fontSize="small" />
              </IconButton>
            </Tooltip>
            {row.isHiddenByAdmin ? (
              <Tooltip title="Restore post">
                <span>
                  <IconButton
                    aria-label="Restore post"
                    size="small"
                    onClick={() => setConfirmTarget({ action: "restore", row })}
                  >
                    <Restore fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            ) : (
              <Tooltip title="Hide post">
                <span>
                  <IconButton
                    aria-label="Hide post"
                    size="small"
                    color="error"
                    onClick={() => setConfirmTarget({ action: "hide", row })}
                  >
                    <VisibilityOffOutlined fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            )}
          </Box>
        </Box>
      </Box>
    )
  }

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.25, mb: 2, alignItems: "center" }}>
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel id="admin-media-status-label">Status</InputLabel>
          <Select
            labelId="admin-media-status-label"
            label="Status"
            value={status}
            onChange={e => setStatus(e.target.value as AdminMediaStatus)}
          >
            <MenuItem value="visible">Visible</MenuItem>
            <MenuItem value="hidden">Hidden</MenuItem>
            <MenuItem value="all">All</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }} role="status">
          <CircularProgress size={32} />
        </Box>
      ) : items.length === 0 ? (
        <EmptyState
          title="No images found"
          description={
            status === "hidden"
              ? "No hidden image posts right now."
              : "When members upload images on posts, they will show up here."
          }
        />
      ) : (
        <>
          <Box
            sx={{
              display: "grid",
              gap: 1.5,
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(3, minmax(0, 1fr))",
                md: "repeat(4, minmax(0, 1fr))",
              },
            }}
          >
            {items.map(renderTile)}
          </Box>

          {hasMore ? (
            <Box
              ref={sentinelRef}
              role="status"
              aria-live="polite"
              sx={{ display: "flex", justifyContent: "center", py: 2.5 }}
            >
              {loadingMore ? <CircularProgress size={24} /> : null}
            </Box>
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        maxWidth="md"
        fullWidth
        aria-labelledby="admin-media-preview-title"
      >
        {preview ? (
          <>
            <DialogTitle id="admin-media-preview-title" sx={{ pr: 2 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
                <UserImage
                  image={preview.user?.picturePath || ""}
                  name={
                    preview.user
                      ? `${preview.user.firstName} ${preview.user.lastName}`
                      : "Unknown author"
                  }
                  size="36px"
                  bgColor={preview.user?.avatarColor}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700 }} noWrap>
                    {preview.user
                      ? `${preview.user.firstName} ${preview.user.lastName}`
                      : "Unknown author"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatPosted(preview.createdAt)}
                    {preview.isHiddenByAdmin ? " - Hidden" : ""}
                  </Typography>
                </Box>
              </Box>
            </DialogTitle>
            <DialogContent dividers>
              {mediaUrl(preview.url) ? (
                <Box
                  component="img"
                  src={mediaUrl(preview.url)}
                  alt=""
                  sx={{
                    width: "100%",
                    maxHeight: "70vh",
                    objectFit: "contain",
                    display: "block",
                    bgcolor: "action.hover",
                    borderRadius: 1,
                  }}
                />
              ) : null}
              {preview.description ? (
                <Typography sx={{ mt: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {preview.description}
                </Typography>
              ) : null}
            </DialogContent>
            <DialogActions sx={{ px: 2, py: 1.25, gap: 0.5 }}>
              <Button onClick={() => router.push(`/post/${preview._id}`)} startIcon={<OpenInNew />}>
                Open post
              </Button>
              {preview.isHiddenByAdmin ? (
                <Button
                  color="primary"
                  startIcon={<Restore />}
                  onClick={() => setConfirmTarget({ action: "restore", row: preview })}
                >
                  Restore
                </Button>
              ) : (
                <Button
                  color="error"
                  startIcon={<VisibilityOffOutlined />}
                  onClick={() => setConfirmTarget({ action: "hide", row: preview })}
                >
                  Hide
                </Button>
              )}
              <Button onClick={() => setPreview(null)}>Close</Button>
            </DialogActions>
          </>
        ) : null}
      </Dialog>

      <AdminConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.action === "restore" ? "Restore post?" : "Hide post?"}
        description={
          confirmTarget?.action === "restore"
            ? "The post and its image will be visible to members again."
            : "The post will be hidden from members. You can restore it later from Admin → Taken down or this Hidden filter."
        }
        confirmLabel={confirmTarget?.action === "restore" ? "Restore" : "Hide"}
        confirmColor={confirmTarget?.action === "restore" ? "primary" : "error"}
        busy={busy}
        onClose={() => !busy && setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return
          if (confirmTarget.action === "restore") {
            void restorePost(confirmTarget.row)
          } else {
            void hidePost(confirmTarget.row)
          }
        }}
      />
    </Box>
  )
}

export default AdminMediaImagesPage
