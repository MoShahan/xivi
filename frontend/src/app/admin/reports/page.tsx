"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  ArticleOutlined,
  ChatBubbleOutlineOutlined,
  Close,
  OpenInNew,
  PersonOutlined,
  Search as SearchIcon,
} from "@mui/icons-material"
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Drawer,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material"
import { useRouter } from "next/navigation"

import EmptyState from "@/components/EmptyState"
import UserImage from "@/components/UserImage"
import AdminConfirmDialog from "@/features/admin/AdminConfirmDialog"
import {
  fetchAdminReport,
  fetchAdminReports,
  resolveAdminReport,
} from "@/features/admin/api"
import type {
  AdminReportResolutionAction,
  AdminReportRow,
  AdminReportStatus,
  AdminReportTargetType,
} from "@/features/admin/types"
import { mediaUrl } from "@/lib/api"
import { getErrorMessage } from "@/lib/errors"
import {
  REPORT_REASON_OPTIONS,
  type ReportReason,
  reportReasonLabel,
  reportTargetLabel,
} from "@/lib/reportContent"
import { formatCompactTime, formatPostTime } from "@/lib/time"
import { useToast } from "@/providers/ToastProvider"

type ConfirmState = {
  action: AdminReportResolutionAction
  title: string
  description: string
  confirmLabel: string
}

const AdminReportsPage = () => {
  const theme = useTheme()
  const router = useRouter()
  const isNarrow = useMediaQuery(theme.breakpoints.down("md"))
  const { success, error: toastError } = useToast()

  const [status, setStatus] = useState<AdminReportStatus | "all">("open")
  const [targetType, setTargetType] = useState<AdminReportTargetType | "all">("all")
  const [reason, setReason] = useState<ReportReason | "all">("all")
  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")
  const [reports, setReports] = useState<AdminReportRow[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<AdminReportRow | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [note, setNote] = useState("")
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [busy, setBusy] = useState(false)
  const loadingMoreRef = useRef(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchAdminReports({
        status,
        targetType,
        reason,
        q,
        page: 1,
        limit: 20,
      })
      setReports(data.reports)
      setPage(data.page)
      setHasMore(data.hasMore)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load reports"))
      setReports([])
      setHasMore(false)
    } finally {
      setLoading(false)
    }
  }, [status, targetType, reason, q, toastError])

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || loadingMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    try {
      const data = await fetchAdminReports({
        status,
        targetType,
        reason,
        q,
        page: page + 1,
        limit: 20,
      })
      setReports(prev => [...prev, ...data.reports])
      setPage(data.page)
      setHasMore(data.hasMore)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not load more reports"))
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }, [hasMore, loading, page, status, targetType, reason, q, toastError])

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
  }, [hasMore, loading, reports.length, loadMore])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      setNote("")
      return
    }
    let cancelled = false
    setDetailLoading(true)
    void (async () => {
      try {
        const row = await fetchAdminReport(selectedId)
        if (!cancelled) {
          setDetail(row)
          setNote(row.moderatorNote || "")
        }
      } catch (err: unknown) {
        if (!cancelled) {
          toastError(getErrorMessage(err, "Could not load report"))
          setSelectedId(null)
        }
      } finally {
        if (!cancelled) setDetailLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selectedId, toastError])

  const runResolve = async (action: AdminReportResolutionAction) => {
    if (!detail) return
    setBusy(true)
    try {
      const updated = await resolveAdminReport(detail._id, {
        action,
        moderatorNote: note.trim(),
      })
      const nextStatus: AdminReportStatus = action === "dismiss" ? "dismissed" : "actioned"
      success(
        action === "dismiss"
          ? "Report dismissed - still listed under Status: Dismissed"
          : action === "hide_post" || action === "hide_comment"
            ? "Content hidden - report under Status: Actioned; restore from Taken down"
            : "Report actioned - still listed under Status: Actioned",
        {
          duration: 6000,
          actionLabel: action === "dismiss" ? "View dismissed" : "View actioned",
          onAction: () => {
            setStatus(nextStatus)
            setSelectedId(updated._id)
          },
        }
      )
      setReports(prev =>
        prev.map(r =>
          r.targetType === updated.targetType &&
          r.targetPostId === updated.targetPostId &&
          r.targetCommentId === updated.targetCommentId &&
          r.targetUserId === updated.targetUserId &&
          r.status === "open"
            ? { ...r, status: updated.status, resolutionAction: updated.resolutionAction }
            : r
        )
      )
      // Drop resolved from open filter list
      if (status === "open") {
        setReports(prev => prev.filter(r => r.status === "open"))
      }
      setDetail(updated)
      setConfirm(null)
      if (status === "open") setSelectedId(null)
    } catch (err: unknown) {
      toastError(getErrorMessage(err, "Could not resolve report"))
    } finally {
      setBusy(false)
    }
  }

  const targetIcon = (type: AdminReportTargetType) => {
    if (type === "post") return <ArticleOutlined fontSize="small" />
    if (type === "comment") return <ChatBubbleOutlineOutlined fontSize="small" />
    return <PersonOutlined fontSize="small" />
  }

  const targetTypeTitle = (type: AdminReportTargetType) => {
    if (type === "post") return "Post"
    if (type === "comment") return "Comment"
    return "Profile"
  }

  const statusLabel = (status: AdminReportRow["status"]) => {
    if (status === "open") return "Open"
    if (status === "actioned") return "Actioned"
    return "Dismissed"
  }

  const personName = (u?: AdminReportRow["targetUser"]) =>
    u ? `${u.firstName} ${u.lastName}`.trim() : "Unknown"

  const detailFieldLabelSx = {
    fontSize: "0.72rem",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase" as const,
    color: "text.secondary",
    mb: 0.35,
  }

  const detailPanel = (
    <Box sx={{ p: { xs: 2, sm: 2.5 }, height: "100%", display: "flex", flexDirection: "column" }}>
      <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", mb: 1.5 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Report detail
        </Typography>
        <IconButton aria-label="Close" onClick={() => setSelectedId(null)} size="small">
          <Close fontSize="small" />
        </IconButton>
      </Box>

      {detailLoading || !detail ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 1.25,
              mb: 2,
              p: 1.5,
              borderRadius: 1,
              border: `1px solid ${theme.palette.divider}`,
              bgcolor: theme.palette.mode === "dark" ? "action.hover" : "background.default",
            }}
          >
            <Box>
              <Typography sx={detailFieldLabelSx}>Reported type</Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                <Box sx={{ color: "text.secondary", display: "flex" }}>{targetIcon(detail.targetType)}</Box>
                <Typography sx={{ fontWeight: 700, fontSize: "0.95rem" }}>
                  {targetTypeTitle(detail.targetType)}
                </Typography>
              </Box>
            </Box>
            <Box>
              <Typography sx={detailFieldLabelSx}>Status</Typography>
              <Chip
                size="small"
                label={statusLabel(detail.status)}
                color={
                  detail.status === "open" ? "warning" : detail.status === "actioned" ? "success" : "default"
                }
                sx={{ fontWeight: 600 }}
              />
            </Box>
            <Box sx={{ gridColumn: "1 / -1" }}>
              <Typography sx={detailFieldLabelSx}>Reason</Typography>
              <Typography sx={{ fontWeight: 600, fontSize: "0.95rem", lineHeight: 1.4 }}>
                {reportReasonLabel(detail.reason, detail.reason === "other" ? "" : detail.customReason)}
              </Typography>
              {detail.reason === "other" && detail.customReason.trim() ? (
                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mt: 0.35, whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                >
                  {detail.customReason.trim()}
                </Typography>
              ) : null}
            </Box>
            {(detail.openCountOnTarget || 0) > 1 ? (
              <Box sx={{ gridColumn: "1 / -1" }}>
                <Chip
                  size="small"
                  color="error"
                  label={`${detail.openCountOnTarget} open reports on this ${reportTargetLabel(detail.targetType)}`}
                />
              </Box>
            ) : null}
          </Box>

          <Typography sx={{ ...detailFieldLabelSx, mb: 0.75 }}>
            {detail.targetType === "post"
              ? "Reported post"
              : detail.targetType === "comment"
                ? "Reported comment"
                : "Reported profile"}
          </Typography>
          {(() => {
            const openHref =
              detail.targetType === "user" && detail.targetUserId
                ? `/profile/${detail.targetUserId}`
                : detail.targetPostId
                  ? `/post/${detail.targetPostId}`
                  : null
            const openTooltip =
              detail.targetType === "user"
                ? "Open profile"
                : detail.targetType === "comment"
                  ? "Open post with this comment"
                  : "Open post"
            const previewBox = (
              <Box
                role={openHref ? "link" : undefined}
                tabIndex={openHref ? 0 : undefined}
                aria-label={openHref ? openTooltip : undefined}
                onClick={() => {
                  if (openHref) router.push(openHref)
                }}
                onKeyDown={e => {
                  if (!openHref) return
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    router.push(openHref)
                  }
                }}
                sx={{
                  mb: 2,
                  p: 1.5,
                  pr: openHref ? 4.5 : 1.5,
                  borderRadius: 1,
                  border: `1px solid ${theme.palette.divider}`,
                  bgcolor: "action.hover",
                  position: "relative",
                  cursor: openHref ? "pointer" : "default",
                  transition: "background-color 120ms ease, border-color 120ms ease",
                  ...(openHref
                    ? {
                        "&:hover": {
                          bgcolor: theme.palette.mode === "dark" ? "action.selected" : "background.paper",
                          borderColor: theme.palette.primary.main,
                        },
                        "&:focus-visible": {
                          outline: `2px solid ${theme.palette.primary.main}`,
                          outlineOffset: 2,
                        },
                      }
                    : null),
                }}
              >
                {openHref ? (
                  <OpenInNew
                    aria-hidden
                    sx={{
                      position: "absolute",
                      top: 10,
                      right: 10,
                      fontSize: "0.85rem",
                      color: "text.secondary",
                    }}
                  />
                ) : null}
                {detail.targetType === "user" ? (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                    <UserImage
                      image={detail.targetUser?.picturePath || ""}
                      name={personName(detail.targetUser)}
                      size="44px"
                      bgColor={detail.targetUser?.avatarColor}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 700 }}>{personName(detail.targetUser)}</Typography>
                      <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {detail.liveTarget?.exists === false
                          ? "Account no longer available"
                          : detail.liveTarget?.isActive === false
                            ? "Account is deactivated"
                            : "Active account"}
                      </Typography>
                    </Box>
                  </Box>
                ) : (
                  <>
                    <Typography
                      sx={{
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                        lineHeight: 1.5,
                        fontSize: "0.95rem",
                        mb: detail.previewImageUrl ? 1.25 : 0,
                      }}
                    >
                      {detail.previewText ||
                        (detail.targetType === "post" ? "(No post text)" : "(No comment text)")}
                    </Typography>
                    {detail.previewImageUrl ? (
                      <Box
                        component="img"
                        src={mediaUrl(detail.previewImageUrl)}
                        alt=""
                        sx={{
                          width: "100%",
                          maxHeight: 160,
                          objectFit: "cover",
                          borderRadius: 0.75,
                          border: `1px solid ${theme.palette.divider}`,
                          bgcolor: "background.paper",
                        }}
                      />
                    ) : null}
                    {detail.liveTarget?.exists === false ? (
                      <Typography variant="caption" sx={{ color: "warning.main", display: "block", mt: 1 }}>
                        Original content is no longer available
                      </Typography>
                    ) : detail.liveTarget?.isHiddenByAdmin || detail.liveTarget?.postHidden ? (
                      <Typography variant="caption" sx={{ color: "warning.main", display: "block", mt: 1 }}>
                        Currently hidden from members
                      </Typography>
                    ) : null}
                  </>
                )}
              </Box>
            )
            return openHref ? (
              <Tooltip title={openTooltip} placement="top" enterDelay={400}>
                {previewBox}
              </Tooltip>
            ) : (
              previewBox
            )
          })()}

          <Box sx={{ display: "grid", gap: 1, mb: 2 }}>
            <Box>
              <Typography sx={detailFieldLabelSx}>Reported user</Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <UserImage
                  image={detail.targetUser?.picturePath || ""}
                  name={personName(detail.targetUser)}
                  size="28px"
                  bgColor={detail.targetUser?.avatarColor}
                />
                <Button
                  size="small"
                  sx={{ textTransform: "none", fontWeight: 700, p: 0, minWidth: 0 }}
                  onClick={() => detail.targetUserId && router.push(`/profile/${detail.targetUserId}`)}
                >
                  {personName(detail.targetUser)}
                </Button>
              </Box>
            </Box>
            <Box>
              <Typography sx={detailFieldLabelSx}>Submitted by</Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <UserImage
                  image={detail.reporter?.picturePath || ""}
                  name={personName(detail.reporter)}
                  size="28px"
                  bgColor={detail.reporter?.avatarColor}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: "0.9rem" }}>
                    {personName(detail.reporter)}
                  </Typography>
                  {detail.createdAt ? (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                      {formatPostTime(detail.createdAt)}
                    </Typography>
                  ) : null}
                </Box>
              </Box>
            </Box>
          </Box>

          {detail.status === "open" ? (
            <>
              <TextField
                label="Moderator note (optional)"
                value={note}
                onChange={e => setNote(e.target.value)}
                fullWidth
                multiline
                minRows={2}
                sx={{ mb: 1.5 }}
                slotProps={{ htmlInput: { maxLength: 500 } }}
              />
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                <Button
                  variant="outlined"
                  sx={{ textTransform: "none", fontWeight: 600 }}
                  onClick={() =>
                    setConfirm({
                      action: "dismiss",
                      title: "Dismiss report?",
                      description: "Mark as reviewed with no action. Content stays visible.",
                      confirmLabel: "Dismiss",
                    })
                  }
                >
                  Dismiss
                </Button>
                {detail.targetType === "post" ? (
                  <Button
                    color="error"
                    variant="contained"
                    sx={{ textTransform: "none", fontWeight: 600 }}
                    onClick={() =>
                      setConfirm({
                        action: "hide_post",
                        title: "Hide this post?",
                        description:
                          "Hide the post from members. You can restore it from Taken down. Related open reports on this post close too.",
                        confirmLabel: "Hide post",
                      })
                    }
                  >
                    Hide post
                  </Button>
                ) : null}
                {detail.targetType === "comment" ? (
                  <Button
                    color="error"
                    variant="contained"
                    sx={{ textTransform: "none", fontWeight: 600 }}
                    onClick={() =>
                      setConfirm({
                        action: "hide_comment",
                        title: "Hide this comment?",
                        description:
                          "Hide the comment from members. You can restore it from Taken down. Related open reports close too.",
                        confirmLabel: "Hide comment",
                      })
                    }
                  >
                    Hide comment
                  </Button>
                ) : null}
                {detail.targetUser?.role !== "admin" ? (
                  <Button
                    color="error"
                    variant="outlined"
                    sx={{ textTransform: "none", fontWeight: 600 }}
                    onClick={() =>
                      setConfirm({
                        action: "deactivate_user",
                        title: "Deactivate this user?",
                        description:
                          "They will not be able to log in. You can reactivate them from Taken down or Users.",
                        confirmLabel: "Deactivate user",
                      })
                    }
                  >
                    Deactivate user
                  </Button>
                ) : null}
              </Box>
            </>
          ) : (
            <Box
              sx={{
                mt: 0.5,
                p: 1.5,
                borderRadius: 1,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: theme.palette.mode === "dark" ? "action.hover" : "background.default",
              }}
            >
              <Typography sx={detailFieldLabelSx}>Resolution</Typography>
              <Typography sx={{ fontWeight: 600, mb: detail.moderatorNote ? 0.75 : 0 }}>
                {detail.resolutionAction
                  ? detail.resolutionAction.replaceAll("_", " ")
                  : statusLabel(detail.status)}
              </Typography>
              {detail.moderatorNote ? (
                <>
                  <Typography sx={detailFieldLabelSx}>Moderator note</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {detail.moderatorNote}
                  </Typography>
                </>
              ) : null}
            </Box>
          )}
        </>
      )}
    </Box>
  )

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Reports
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 2, lineHeight: 1.5 }}>
        Inbox defaults to open reports. Use Status to see Dismissed, Actioned, or All. Hidden posts and
        comments are also listed under Taken down so you can restore them.
      </Typography>

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.25, mb: 2, alignItems: "center" }}>
        <TextField
          size="small"
          value={qInput}
          onChange={e => setQInput(e.target.value)}
          placeholder="Search preview text"
          aria-label="Search reports"
          sx={{ minWidth: { xs: "100%", sm: 220 }, flex: { sm: "1 1 200px" }, maxWidth: 360 }}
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
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel id="report-status-label">Status</InputLabel>
          <Select
            labelId="report-status-label"
            label="Status"
            value={status}
            onChange={e => setStatus(e.target.value as AdminReportStatus | "all")}
          >
            <MenuItem value="open">Open</MenuItem>
            <MenuItem value="actioned">Actioned</MenuItem>
            <MenuItem value="dismissed">Dismissed</MenuItem>
            <MenuItem value="all">All</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel id="report-type-label">Type</InputLabel>
          <Select
            labelId="report-type-label"
            label="Type"
            value={targetType}
            onChange={e => setTargetType(e.target.value as AdminReportTargetType | "all")}
          >
            <MenuItem value="all">All types</MenuItem>
            <MenuItem value="post">Posts</MenuItem>
            <MenuItem value="comment">Comments</MenuItem>
            <MenuItem value="user">Users</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel id="report-reason-label">Reason</InputLabel>
          <Select
            labelId="report-reason-label"
            label="Reason"
            value={reason}
            onChange={e => setReason(e.target.value as ReportReason | "all")}
          >
            <MenuItem value="all">All reasons</MenuItem>
            {REPORT_REASON_OPTIONS.map(opt => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: isNarrow ? "1fr" : "minmax(0, 1fr) 360px",
          gap: 2,
          alignItems: "start",
        }}
      >
        <Box>
          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }} role="status">
              <CircularProgress size={32} />
            </Box>
          ) : reports.length === 0 ? (
            <EmptyState
              title="No reports"
              description={
                status === "open"
                  ? "No open reports right now. Switch Status to Dismissed, Actioned, or All to see resolved ones."
                  : status === "dismissed"
                    ? "No dismissed reports match these filters."
                    : status === "actioned"
                      ? "No actioned reports match these filters."
                      : "Nothing matches these filters."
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
                {reports.map((row, index) => {
                  const selected = row._id === selectedId
                  return (
                    <Box
                      key={row._id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(row._id)}
                      onKeyDown={e => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          setSelectedId(row._id)
                        }
                      }}
                      sx={{
                        display: "flex",
                        gap: 1.5,
                        px: 1.5,
                        py: 1.25,
                        cursor: "pointer",
                        borderTop: index === 0 ? "none" : `1px solid ${theme.palette.divider}`,
                        bgcolor: selected ? "action.selected" : "transparent",
                        "&:hover": { bgcolor: selected ? "action.selected" : "action.hover" },
                      }}
                    >
                      <Box sx={{ pt: 0.35, color: "text.secondary" }}>{targetIcon(row.targetType)}</Box>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mb: 0.35, alignItems: "center" }}>
                          <Typography sx={{ fontWeight: 700, fontSize: "0.9rem" }}>
                            {reportReasonLabel(row.reason, row.customReason)}
                          </Typography>
                          <Chip size="small" label={targetTypeTitle(row.targetType)} variant="outlined" />
                          {status !== "open" || row.status !== "open" ? (
                            <Chip
                              size="small"
                              label={statusLabel(row.status)}
                              color={
                                row.status === "open"
                                  ? "warning"
                                  : row.status === "actioned"
                                    ? "success"
                                    : "default"
                              }
                            />
                          ) : null}
                          {(row.openCountOnTarget || 0) > 1 && row.status === "open" ? (
                            <Chip size="small" color="warning" label={`${row.openCountOnTarget}×`} />
                          ) : null}
                        </Box>
                        <Typography
                          variant="body2"
                          sx={{
                            color: "text.secondary",
                            mb: 0.5,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {row.previewText || "(No preview)"}
                        </Typography>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <UserImage
                            image={row.targetUser?.picturePath || ""}
                            name={personName(row.targetUser)}
                            size="24px"
                            bgColor={row.targetUser?.avatarColor}
                          />
                          <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {personName(row.targetUser)}
                            {row.createdAt ? ` · ${formatCompactTime(row.createdAt)}` : ""}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  )
                })}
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
        </Box>

        {!isNarrow ? (
          <Box
            sx={{
              position: "sticky",
              top: 72,
              borderRadius: 1,
              border: `1px solid ${theme.palette.divider}`,
              bgcolor: "background.alt",
              minHeight: 320,
              display: selectedId ? "block" : "flex",
              alignItems: selectedId ? undefined : "center",
              justifyContent: selectedId ? undefined : "center",
            }}
          >
            {selectedId ? (
              detailPanel
            ) : (
              <Typography sx={{ color: "text.secondary", p: 3, textAlign: "center" }}>
                Select a report to review
              </Typography>
            )}
          </Box>
        ) : null}
      </Box>

      {isNarrow ? (
        <Drawer
          anchor="bottom"
          open={Boolean(selectedId)}
          onClose={() => setSelectedId(null)}
          slotProps={{
            paper: { sx: { maxHeight: "88vh", borderTopLeftRadius: 12, borderTopRightRadius: 12 } },
          }}
        >
          {detailPanel}
        </Drawer>
      ) : null}

      <AdminConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title || ""}
        description={confirm?.description || ""}
        confirmLabel={confirm?.confirmLabel}
        confirmColor={confirm?.action === "dismiss" ? "primary" : "error"}
        busy={busy}
        onClose={() => !busy && setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return
          void runResolve(confirm.action)
        }}
      />
    </Box>
  )
}

export default AdminReportsPage
