"use client"

import { type ReactNode, useState } from "react"
import {
  ArrowBack,
  ArticleOutlined,
  Close,
  DashboardOutlined,
  FlagOutlined,
  Menu as MenuIcon,
  PeopleOutlined,
  PermMediaOutlined,
  VisibilityOffOutlined,
} from "@mui/icons-material"
import {
  Box,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material"
import { usePathname, useRouter } from "next/navigation"

import BrandLogo from "@/components/BrandLogo"
import FlexBetween from "@/components/FlexBetween"
import { navListItemSelectedSx, navListItemSx } from "@/components/sharedSx"

const SIDEBAR_WIDTH = 248
const TOPBAR_HEIGHT = 56

type AdminShellProps = {
  children: ReactNode
}

type NavItem = {
  id: string
  label: string
  href: string
  icon: ReactNode
  match: (pathname: string) => boolean
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/admin",
    icon: <DashboardOutlined />,
    match: p => p === "/admin",
  },
  {
    id: "users",
    label: "Users",
    href: "/admin/users",
    icon: <PeopleOutlined />,
    match: p => p.startsWith("/admin/users"),
  },
  {
    id: "posts",
    label: "Posts",
    href: "/admin/posts",
    icon: <ArticleOutlined />,
    match: p => p.startsWith("/admin/posts"),
  },
  {
    id: "media",
    label: "Media",
    href: "/admin/media",
    icon: <PermMediaOutlined />,
    match: p => p.startsWith("/admin/media"),
  },
  {
    id: "reports",
    label: "Reports",
    href: "/admin/reports",
    icon: <FlagOutlined />,
    match: p => p.startsWith("/admin/reports"),
  },
  {
    id: "taken-down",
    label: "Taken down",
    href: "/admin/taken-down",
    icon: <VisibilityOffOutlined />,
    match: p => p.startsWith("/admin/taken-down"),
  },
]

const AdminShell = ({ children }: AdminShellProps) => {
  const theme = useTheme()
  const router = useRouter()
  const pathname = usePathname() || ""
  const isWide = useMediaQuery("(min-width: 1000px)")
  const [mobileOpen, setMobileOpen] = useState(false)
  const isDark = theme.palette.mode === "dark"
  const alt = theme.palette.background.alt

  const closeMobile = () => setMobileOpen(false)
  const navigate = (href: string) => {
    closeMobile()
    router.push(href)
  }

  const title = NAV_ITEMS.find(item => item.match(pathname))?.label || "Admin"

  const navList = (
    <List sx={{ px: 1, py: 0.5, flex: 1 }}>
      {NAV_ITEMS.map(item => {
        const selected = item.match(pathname)
        return (
          <ListItemButton
            key={item.id}
            selected={selected}
            onClick={() => navigate(item.href)}
            sx={navListItemSelectedSx(isDark)}
          >
            <ListItemIcon sx={{ minWidth: 40, color: selected ? "primary.main" : undefined }}>
              {item.icon}
            </ListItemIcon>
            <ListItemText
              primary={item.label}
              slotProps={{
                primary: { sx: { fontWeight: selected ? 700 : 500, fontSize: "0.925rem" } },
              }}
            />
          </ListItemButton>
        )
      })}
    </List>
  )

  const sideBody = (opts?: { showBrand?: boolean }) => (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      {opts?.showBrand !== false ? (
        <Box
          sx={{
            height: TOPBAR_HEIGHT,
            flexShrink: 0,
            px: 2,
            display: "flex",
            alignItems: "center",
            borderBottom: `1px solid ${theme.palette.divider}`,
            boxSizing: "border-box",
          }}
        >
          <BrandLogo size="nav" onClick={() => navigate("/home")} />
        </Box>
      ) : null}
      <Box sx={{ px: 2, pt: 1.5, pb: 0.5 }}>
        <Typography
          variant="overline"
          sx={{ color: "text.secondary", letterSpacing: "0.08em", fontWeight: 700 }}
        >
          Admin
        </Typography>
      </Box>
      {navList}
      <Box sx={{ mt: "auto" }}>
        <Divider />
        <List sx={{ px: 1, py: 0.5 }}>
          <ListItemButton onClick={() => navigate("/home")} sx={navListItemSx}>
            <ListItemIcon sx={{ minWidth: 40 }}>
              <ArrowBack />
            </ListItemIcon>
            <ListItemText primary="Back to app" />
          </ListItemButton>
        </List>
      </Box>
    </Box>
  )

  return (
    <Box sx={{ display: "flex", minHeight: "100dvh", bgcolor: "background.default" }}>
      {isWide ? (
        <Box
          component="nav"
          aria-label="Admin"
          sx={{
            width: SIDEBAR_WIDTH,
            flexShrink: 0,
            borderRight: `1px solid ${theme.palette.divider}`,
            bgcolor: alt,
            position: "sticky",
            top: 0,
            alignSelf: "flex-start",
            height: "100dvh",
            overflowY: "auto",
          }}
        >
          {sideBody()}
        </Box>
      ) : null}

      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Box
          component="header"
          sx={{
            position: "sticky",
            top: 0,
            zIndex: theme.zIndex.appBar,
            height: TOPBAR_HEIGHT,
            flexShrink: 0,
            boxSizing: "border-box",
            borderBottom: `1px solid ${theme.palette.divider}`,
            bgcolor: alt,
            display: "flex",
            alignItems: "center",
            px: { xs: 1, sm: 1.5 },
          }}
        >
          <FlexBetween sx={{ width: "100%", gap: 1 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
              {!isWide ? (
                <>
                  <IconButton
                    onClick={() => setMobileOpen(true)}
                    aria-label="Open admin menu"
                    aria-expanded={mobileOpen}
                  >
                    <MenuIcon />
                  </IconButton>
                  <BrandLogo size="nav" onClick={() => navigate("/home")} />
                </>
              ) : (
                <Typography variant="h6" sx={{ fontWeight: 700, fontSize: "1.05rem" }}>
                  {title}
                </Typography>
              )}
            </Box>
            {!isWide ? (
              <Typography variant="subtitle2" sx={{ fontWeight: 700, pr: 1 }}>
                {title}
              </Typography>
            ) : null}
          </FlexBetween>
        </Box>

        <Box
          component="main"
          sx={{
            flex: 1,
            px: { xs: 1.5, sm: 2.5, md: 3 },
            py: { xs: 2, sm: 2.5 },
            maxWidth: 1200,
            width: "100%",
            mx: "auto",
            boxSizing: "border-box",
          }}
        >
          {children}
        </Box>
      </Box>

      <Drawer
        anchor="left"
        open={!isWide && mobileOpen}
        onClose={closeMobile}
        slotProps={{
          paper: {
            sx: {
              width: "min(300px, 88vw)",
              bgcolor: alt,
              borderRight: `1px solid ${theme.palette.divider}`,
              backgroundImage: "none",
            },
          },
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
          <FlexBetween sx={{ px: 2, py: 1.25 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Admin menu
            </Typography>
            <IconButton onClick={closeMobile} aria-label="Close admin menu">
              <Close />
            </IconButton>
          </FlexBetween>
          <Divider />
          {sideBody({ showBrand: false })}
        </Box>
      </Drawer>
    </Box>
  )
}

export default AdminShell
