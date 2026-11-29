"use client"

import { Box, Typography, useTheme } from "@mui/material"

type StatCardProps = {
  label: string
  value: string | number
  hint?: string
  accent?: string
}

const StatCard = ({ label, value, hint, accent }: StatCardProps) => {
  const theme = useTheme()
  const bar = accent || theme.palette.primary.main

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 2.5,
        border: `1px solid ${theme.palette.divider}`,
        bgcolor: "background.alt",
        position: "relative",
        overflow: "hidden",
        minHeight: 108,
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 4,
          bgcolor: bar,
        }}
      />
      <Typography
        variant="body2"
        sx={{ color: "text.secondary", fontWeight: 600, mb: 0.75, pl: 0.5 }}
      >
        {label}
      </Typography>
      <Typography
        variant="h4"
        sx={{
          fontWeight: 700,
          fontFamily: 'var(--font-display), Georgia, "Times New Roman", serif',
          lineHeight: 1.15,
          pl: 0.5,
          fontSize: { xs: "1.65rem", sm: "1.85rem" },
        }}
      >
        {value}
      </Typography>
      {hint ? (
        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.75, pl: 0.5 }}>
          {hint}
        </Typography>
      ) : null}
    </Box>
  )
}

export default StatCard
