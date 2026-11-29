"use client"

import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material"

type AdminConfirmDialogProps = {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  confirmColor?: "error" | "primary"
  busy?: boolean
  onClose: () => void
  onConfirm: () => void
}

const AdminConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  confirmColor = "error",
  busy = false,
  onClose,
  onConfirm,
}: AdminConfirmDialogProps) => {
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{description}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none" }}>
          Cancel
        </Button>
        <Button
          color={confirmColor}
          variant="contained"
          disabled={busy}
          onClick={onConfirm}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
          sx={{ textTransform: "none", fontWeight: 600 }}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default AdminConfirmDialog
