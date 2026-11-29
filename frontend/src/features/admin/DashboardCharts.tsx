"use client"

import { Box, Typography, useTheme } from "@mui/material"
import {
  Area,
  AreaChart,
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

const DashboardCharts = ({ summary }: DashboardChartsProps) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === "dark"
  const grid = theme.palette.divider
  const tick = theme.palette.text.secondary
  const tooltipBg = theme.palette.background.alt
  const tooltipBorder = theme.palette.divider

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
    label: formatDayLabel(row.day),
  }))

  const chartCardSx = {
    p: 2,
    borderRadius: 2.5,
    border: `1px solid ${theme.palette.divider}`,
    bgcolor: "background.alt",
    height: "100%",
  }

  return (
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
        {pieData.length === 0 ? (
          <Box sx={{ py: 6, textAlign: "center" }}>
            <Typography variant="body2" color="text.secondary">
              No users yet
            </Typography>
          </Box>
        ) : (
          <Box sx={{ width: "100%", height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={2}
                  stroke="none"
                >
                  {pieData.map(entry => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: 8,
                  }}
                  formatter={(value, name) => {
                    const n = typeof value === "number" ? value : Number(value) || 0
                    const total = summary.usersTotal || 1
                    const pct = Math.round((n / total) * 100)
                    return [`${n} (${pct}%)`, String(name)]
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Box>
        )}
      </Box>

      <Box sx={chartCardSx}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
          Activity - last 14 days
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
          New signups and posts by day (UTC)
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
                  <stop
                    offset="0%"
                    stopColor={isDark ? theme.palette.neutral.mediumMain : theme.palette.neutral.dark}
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="100%"
                    stopColor={isDark ? theme.palette.neutral.mediumMain : theme.palette.neutral.dark}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: tick, fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  background: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 8,
                }}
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
                stroke={isDark ? theme.palette.neutral.mediumMain : theme.palette.neutral.dark}
                fill="url(#adminPostsFill)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
      </Box>
    </Box>
  )
}

export default DashboardCharts
