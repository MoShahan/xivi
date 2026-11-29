"use client"

import { Box, Typography, useTheme } from "@mui/material"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import type { AdminSummary } from "./types"

type DashboardChartsProps = {
  summary: AdminSummary
}

function formatDayLabel(day: string) {
  const parts = day.split("-")
  if (parts.length !== 3) return day
  const month = Number(parts[1])
  const d = Number(parts[2])
  if (!Number.isFinite(month) || !Number.isFinite(d)) return day
  return `${month}/${d}`
}

function reasonLabel(reason: string) {
  return reason
    .split("_")
    .map(part => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(" ")
}

const DashboardCharts = ({ summary }: DashboardChartsProps) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === "dark"
  const grid = theme.palette.divider
  const tick = theme.palette.text.secondary
  const tooltipBg = theme.palette.background.alt
  const tooltipBorder = theme.palette.divider
  const muted = isDark ? theme.palette.neutral.mediumMain : theme.palette.neutral.dark
  const amber = "#B45309"
  const teal = "#0F766E"
  const slate = "#78716C"

  const pieData = [
    { name: "Active", value: summary.usersActive, color: theme.palette.primary.main },
    {
      name: "Deactivated",
      value: summary.usersDeactivated,
      color: isDark ? theme.palette.neutral.medium : theme.palette.neutral.main,
    },
  ].filter(d => d.value > 0)

  const activity = summary.activity.map(row => ({
    ...row,
    reports: row.reports ?? 0,
    label: formatDayLabel(row.day),
  }))

  const status = summary.reportsByStatus ?? { open: 0, dismissed: 0, actioned: 0 }
  const target = summary.reportsByTargetType ?? { post: 0, comment: 0, user: 0 }

  const reportStatusData = [
    { name: "Open", value: status.open, color: amber },
    { name: "Dismissed", value: status.dismissed, color: slate },
    { name: "Actioned", value: status.actioned, color: teal },
  ].filter(d => d.value > 0)

  const reportTargetData = [
    { name: "Posts", value: target.post, color: theme.palette.primary.main },
    { name: "Comments", value: target.comment, color: muted },
    { name: "Users", value: target.user, color: amber },
  ].filter(d => d.value > 0)

  const reasonData = (summary.reportsByReason ?? [])
    .filter(row => row.count > 0)
    .map(row => ({
      reason: row.reason,
      label: reasonLabel(row.reason),
      count: row.count,
    }))

  const moderationData = [
    { name: "Visible posts", value: summary.postsTotal, color: theme.palette.primary.main },
    { name: "Hidden posts", value: summary.postsHidden ?? 0, color: slate },
    { name: "Hidden comments", value: summary.commentsHidden ?? 0, color: amber },
  ]

  const reportsTotal =
    (status.open || 0) + (status.dismissed || 0) + (status.actioned || 0)

  const chartCardSx = {
    p: 2,
    borderRadius: 2.5,
    border: `1px solid ${theme.palette.divider}`,
    bgcolor: "background.alt",
    height: "100%",
  }

  const tooltipStyle = {
    background: tooltipBg,
    border: `1px solid ${tooltipBorder}`,
    borderRadius: 8,
  }

  const emptyBox = (message: string) => (
    <Box sx={{ py: 6, textAlign: "center" }}>
      <Typography variant="body2" color="text.secondary">
        {message}
      </Typography>
    </Box>
  )

  const donut = (
    data: Array<{ name: string; value: number; color: string }>,
    total: number,
    emptyMessage: string
  ) =>
    data.length === 0 ? (
      emptyBox(emptyMessage)
    ) : (
      <Box sx={{ width: "100%", height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={88}
              paddingAngle={2}
              stroke="none"
            >
              {data.map(entry => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value, name) => {
                const n = typeof value === "number" ? value : Number(value) || 0
                const denom = total || 1
                const pct = Math.round((n / denom) * 100)
                return [`${n} (${pct}%)`, String(name)]
              }}
            />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </Box>
    )

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1.4fr)" },
        }}
      >
        <Box sx={chartCardSx}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            User status
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
            Active vs deactivated accounts
          </Typography>
          {donut(pieData, summary.usersTotal, "No users yet")}
        </Box>

        <Box sx={chartCardSx}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            Activity - last 14 days
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
            New signups, posts, and reports by day (UTC)
          </Typography>
          <Box sx={{ width: "100%", height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activity} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminUsersFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={theme.palette.primary.main} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={theme.palette.primary.main} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="adminPostsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={muted} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={muted} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="adminReportsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={amber} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={amber} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tick, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tick, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(_, payload) => {
                    const day = payload?.[0]?.payload?.day
                    return typeof day === "string" ? day : ""
                  }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="users"
                  name="Signups"
                  stroke={theme.palette.primary.main}
                  fill="url(#adminUsersFill)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="posts"
                  name="Posts"
                  stroke={muted}
                  fill="url(#adminPostsFill)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="reports"
                  name="Reports"
                  stroke={amber}
                  fill="url(#adminReportsFill)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
        </Box>
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
        }}
      >
        <Box sx={chartCardSx}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            Reports by status
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
            Open, dismissed, and actioned totals
          </Typography>
          {donut(reportStatusData, reportsTotal, "No reports yet")}
        </Box>

        <Box sx={chartCardSx}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            Reports by target
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
            Posts, comments, and user profiles reported
          </Typography>
          {donut(reportTargetData, reportsTotal, "No reports yet")}
        </Box>
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.35fr) minmax(0, 1fr)" },
        }}
      >
        <Box sx={chartCardSx}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            Report reasons
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
            Why members are flagging content
          </Typography>
          {reasonData.length === 0 ? (
            emptyBox("No reports yet")
          ) : (
            <Box sx={{ width: "100%", height: Math.max(260, reasonData.length * 36) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={reasonData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid stroke={grid} strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: tick, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={110}
                    tick={{ fill: tick, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Reports" fill={theme.palette.primary.main} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Box>

        <Box sx={chartCardSx}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            Moderation snapshot
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
            Visible posts vs admin take-downs
          </Typography>
          <Box sx={{ width: "100%", height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={moderationData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: tick, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tick, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="value" name="Count" radius={[4, 4, 0, 0]}>
                  {moderationData.map(entry => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

export default DashboardCharts
