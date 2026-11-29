"use client"

import { type ReactNode, useEffect } from "react"
import { Box, CircularProgress } from "@mui/material"
import { useRouter } from "next/navigation"

import { useAppSelector } from "@/app/hooks"
import AdminShell from "@/features/admin/AdminShell"

const AdminLayout = ({ children }: { children: ReactNode }) => {
  const router = useRouter()
  const user = useAppSelector(state => state.user)
  const accessToken = useAppSelector(state => state.accessToken)
  const isAdmin = user?.role === "admin"

  useEffect(() => {
    // Wait until auth has a user (or AuthProvider sends guests to login).
    if (!accessToken) return
    if (user && !isAdmin) {
      router.replace("/home")
    }
  }, [accessToken, user, isAdmin, router])

  if (!accessToken || !user) {
    return (
      <Box
        sx={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: "background.default",
        }}
        role="status"
        aria-label="Loading admin"
      >
        <CircularProgress size={32} />
      </Box>
    )
  }

  if (!isAdmin) {
    return (
      <Box
        sx={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: "background.default",
        }}
        role="status"
        aria-label="Redirecting"
      >
        <CircularProgress size={32} />
      </Box>
    )
  }

  return <AdminShell>{children}</AdminShell>
}

export default AdminLayout
