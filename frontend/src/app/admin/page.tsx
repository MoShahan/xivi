"use client"

import { useCallback, useEffect, useState } from "react"
import { Alert, Box, CircularProgress, Typography } from "@mui/material"

import { fetchAdminSummary } from "@/features/admin/api"
import DashboardCharts from "@/features/admin/DashboardCharts"
import StatCard from "@/features/admin/StatCard"
import type { AdminSummary } from "@/features/admin/types"
import { getErrorMessage } from "@/lib/errors"

function pct(part: number, total: number) {
  if (!total) return "0%"
  return `${Math.round((part / total) * 100)}%`
}

const AdminDashboardPage = () => {
  const [summary, setSummary] = useState<AdminSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAdminSummary()
      setSummary(data)
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Could not load admin summary"))
      setSummary(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const boot = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(boot)
  }, [load])

  if (loading && !summary) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }} role="status">
        <CircularProgress size={36} />
      </Box>
    )
  }

  if (error && !summary) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    )
  }

  if (!summary) return null

  const activePct = pct(summary.usersActive, summary.usersTotal)
  const deactivatedPct = pct(summary.usersDeactivated, summary.usersTotal)

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Dashboard
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 2.5, lineHeight: 1.5 }}>
        Site overview for moderation. Counts refresh when you open this page.
      </Typography>

      {error ? (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gap: 1.75,
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            md: "repeat(3, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
          mb: 2.5,
        }}
      >
        <StatCard label="Users" value={summary.usersTotal} hint={`${summary.usersAdmin} admin`} />
        <StatCard
          label="Active"
          value={summary.usersActive}
          hint={`${activePct} of users`}
          accent="#4F7A5A"
        />
        <StatCard
          label="Deactivated"
          value={summary.usersDeactivated}
          hint={`${deactivatedPct} of users`}
          accent="#A8A29E"
        />
        <StatCard label="Posts" value={summary.postsTotal} />
        <StatCard label="Comments" value={summary.commentsTotal} />
        <StatCard
          label="Open reports"
          value={summary.reportsOpen ?? 0}
          hint="Needs review"
          accent="#B45309"
        />
        <StatCard
          label="Hidden posts"
          value={summary.postsHidden ?? 0}
          hint="Taken down"
          accent="#78716C"
        />
        <StatCard
          label="Hidden comments"
          value={summary.commentsHidden ?? 0}
          hint="Taken down"
          accent="#78716C"
        />
      </Box>

      <DashboardCharts summary={summary} />
    </Box>
  )
}

export default AdminDashboardPage
