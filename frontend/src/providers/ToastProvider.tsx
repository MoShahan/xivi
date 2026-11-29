"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { Alert, Button, Snackbar } from "@mui/material"

export type ToastSeverity = "success" | "error" | "warning" | "info"

export type ToastOptions = {
  /** Auto-hide duration in ms (default 3500). */
  duration?: number
  actionLabel?: string
  onAction?: () => void
}

type ToastApi = {
  showToast: (message: string, severity?: ToastSeverity, options?: ToastOptions) => void
  success: (message: string, options?: ToastOptions) => void
  error: (message: string, options?: ToastOptions) => void
  info: (message: string, options?: ToastOptions) => void
  warning: (message: string, options?: ToastOptions) => void
}

const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider")
  }
  return ctx
}

const AUTO_HIDE_MS = 3500

const ToastProvider = ({ children }: { children: React.ReactNode }) => {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState("")
  const [severity, setSeverity] = useState<ToastSeverity>("info")
  const [duration, setDuration] = useState(AUTO_HIDE_MS)
  const [actionLabel, setActionLabel] = useState<string | null>(null)
  const [onAction, setOnAction] = useState<(() => void) | null>(null)

  const showToast = useCallback((msg: string, sev: ToastSeverity = "info", options?: ToastOptions) => {
    setMessage(msg)
    setSeverity(sev)
    setDuration(options?.duration ?? AUTO_HIDE_MS)
    setActionLabel(options?.actionLabel ?? null)
    setOnAction(() => options?.onAction ?? null)
    setOpen(true)
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      showToast,
      success: (msg, options) => showToast(msg, "success", options),
      error: (msg, options) => showToast(msg, "error", options),
      info: (msg, options) => showToast(msg, "info", options),
      warning: (msg, options) => showToast(msg, "warning", options),
    }),
    [showToast]
  )

  const handleAction = () => {
    onAction?.()
    setOpen(false)
  }

  return (
    <ToastContext.Provider value={api}>
      {children}
      <Snackbar
        open={open}
        autoHideDuration={duration}
        onClose={(_, reason) => {
          if (reason === "clickaway") return
          setOpen(false)
        }}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={severity}
          variant="filled"
          onClose={() => setOpen(false)}
          action={
            actionLabel ? (
              <Button color="inherit" size="small" onClick={handleAction} sx={{ fontWeight: 700 }}>
                {actionLabel}
              </Button>
            ) : undefined
          }
          sx={{
            // Hug content so the centered snackbar doesn’t stretch with a hollow middle.
            width: "auto",
            maxWidth: "min(480px, calc(100vw - 2rem))",
            alignItems: "center",
            boxShadow: 3,
          }}
          role={severity === "error" ? "alert" : "status"}
        >
          {message}
        </Alert>
      </Snackbar>
    </ToastContext.Provider>
  )
}

export default ToastProvider
