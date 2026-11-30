"use client"

import { type ReactNode } from "react"
import { Box, Tab, Tabs, Typography } from "@mui/material"
import { usePathname, useRouter } from "next/navigation"

const CATEGORIES = [
  { label: "Images", href: "/admin/media/images" },
  { label: "Video", href: "/admin/media/videos" },
  { label: "GIF", href: "/admin/media/gifs" },
  { label: "Audio", href: "/admin/media/audio" },
] as const

const AdminMediaLayout = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname() || ""
  const router = useRouter()
  const active = CATEGORIES.find(c => pathname.startsWith(c.href))?.href ?? CATEGORIES[0].href

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Media
      </Typography>
      <Typography sx={{ color: "text.secondary", mb: 1.5, lineHeight: 1.5 }}>
        Review uploaded media across the app. Hide posts with content that violates the rules.
      </Typography>

      <Tabs
        value={active}
        onChange={(_, value: string) => router.push(value)}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Media categories"
        sx={{ mb: 2, borderBottom: 1, borderColor: "divider", minHeight: 42 }}
      >
        {CATEGORIES.map(cat => (
          <Tab key={cat.href} label={cat.label} value={cat.href} sx={{ minHeight: 42, textTransform: "none" }} />
        ))}
      </Tabs>

      {children}
    </Box>
  )
}

export default AdminMediaLayout
