"use client"

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material"
import { Formik } from "formik"

import { api } from "@/lib/api"
import { getErrorMessage } from "@/lib/errors"
import {
  CUSTOM_REASON_MAX,
  REPORT_REASON_OPTIONS,
  reportContentSchema,
  type ReportFormValues,
  reportTargetLabel,
  type ReportTargetType,
} from "@/lib/reportContent"
import { useToast } from "@/providers/ToastProvider"

type ReportDialogProps = {
  open: boolean
  onClose: () => void
  targetType: ReportTargetType
  /** Required for post and comment reports. */
  postId?: string
  /** Required for comment reports. */
  commentId?: string
  /** Required for user reports. */
  userId?: string
  /** Short label for the dialog title (post / person name). */
  subjectLabel?: string
  onReported?: () => void
}

const initialValues: ReportFormValues = { reason: "", customReason: "" }

const ReportDialog = ({
  open,
  onClose,
  targetType,
  postId,
  commentId,
  userId,
  subjectLabel,
  onReported,
}: ReportDialogProps) => {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"))
  const { success, error: toastError } = useToast()
  const noun = reportTargetLabel(targetType)
  const titleSubject = subjectLabel?.trim() || noun

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      fullScreen={fullScreen}
      maxWidth="xs"
      aria-labelledby="report-dialog-title"
    >
      <Formik
        initialValues={initialValues}
        validationSchema={reportContentSchema}
        enableReinitialize
        onSubmit={async (values, helpers) => {
          try {
            const body: Record<string, string> = {
              targetType,
              reason: values.reason,
              customReason: values.reason === "other" ? values.customReason.trim() : "",
            }
            if (targetType === "post" && postId) body.postId = postId
            if (targetType === "comment") {
              if (postId) body.postId = postId
              if (commentId) body.commentId = commentId
            }
            if (targetType === "user" && userId) body.userId = userId

            await api.post("/reports", body)
            success("Thanks - we’ll review this")
            onReported?.()
            onClose()
          } catch (err: unknown) {
            toastError(getErrorMessage(err, "Couldn’t submit report"))
            helpers.setSubmitting(false)
          }
        }}
      >
        {({ values, errors, touched, handleChange, handleBlur, handleSubmit, isSubmitting, setFieldValue }) => (
          <Box component="form" onSubmit={handleSubmit} noValidate>
            <DialogTitle id="report-dialog-title" sx={{ fontWeight: 700 }}>
              Report {titleSubject}
            </DialogTitle>
            <DialogContent>
              <Typography sx={{ color: "text.secondary", fontSize: "0.9rem", mb: 2 }}>
                Reports are reviewed by admins. The person you report is not notified that you filed this.
              </Typography>
              <FormControl
                component="fieldset"
                error={Boolean(touched.reason && errors.reason)}
                disabled={isSubmitting}
                fullWidth
              >
                <FormLabel id="report-reason-label" sx={{ fontWeight: 700, mb: 0.75, color: "text.primary" }}>
                  Why are you reporting this {noun}?
                </FormLabel>
                <RadioGroup
                  aria-labelledby="report-reason-label"
                  name="reason"
                  value={values.reason}
                  onChange={event => {
                    void setFieldValue("reason", event.target.value)
                    if (event.target.value !== "other") {
                      void setFieldValue("customReason", "")
                    }
                  }}
                >
                  {REPORT_REASON_OPTIONS.map(option => (
                    <FormControlLabel
                      key={option.value}
                      value={option.value}
                      control={<Radio />}
                      label={option.label}
                    />
                  ))}
                </RadioGroup>
                {touched.reason && errors.reason ? (
                  <FormHelperText role="alert">{errors.reason}</FormHelperText>
                ) : null}
              </FormControl>
              {values.reason === "other" ? (
                <TextField
                  name="customReason"
                  label="Tell us a bit more"
                  value={values.customReason}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={Boolean(touched.customReason && errors.customReason)}
                  helperText={
                    touched.customReason && errors.customReason
                      ? errors.customReason
                      : `${values.customReason.length}/${CUSTOM_REASON_MAX}`
                  }
                  fullWidth
                  multiline
                  minRows={2}
                  slotProps={{ htmlInput: { maxLength: CUSTOM_REASON_MAX } }}
                  disabled={isSubmitting}
                  sx={{ mt: 1.5 }}
                />
              ) : null}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={onClose} disabled={isSubmitting} sx={{ textTransform: "none" }}>
                Cancel
              </Button>
              <Button
                type="submit"
                color="error"
                variant="contained"
                disabled={isSubmitting}
                autoFocus
                sx={{ textTransform: "none", fontWeight: 700 }}
              >
                {isSubmitting ? "Submitting…" : "Submit report"}
              </Button>
            </DialogActions>
          </Box>
        )}
      </Formik>
    </Dialog>
  )
}

export default ReportDialog
