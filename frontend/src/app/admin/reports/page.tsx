"use client"

import { Typography } from "@mui/material"

import EmptyState from "@/components/EmptyState"

const AdminReportsPage = () => {
  return (
    <>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Reports
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 2, lineHeight: 1.5 }}>
        Moderation queue for user, post, and comment reports.
      </Typography>
      <EmptyState
        title="Reports coming soon"
        description="Reporting is not wired up yet. When user, post, and comment reports ship, open items will show up here for review."
      />
    </>
  )
}

export default AdminReportsPage
