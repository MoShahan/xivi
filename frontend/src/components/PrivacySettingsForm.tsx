"use client"

import { useEffect, useState } from "react"
import {
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography,
  useTheme,
} from "@mui/material"
import { Formik } from "formik"

import { api } from "@/lib/api"
import { getErrorMessage } from "@/lib/errors"
import {
  DEFAULT_PRIVACY,
  normalizePrivacy,
  PRIVACY_AUDIENCE_LABELS,
  PRIVACY_AUDIENCES,
  type PrivacyAudience,
  type PrivacyKey,
  type PrivacySettings,
  privacySettingsSchema,
} from "@/lib/privacy"
import { useToast } from "@/providers/ToastProvider"

type FieldDef = { key: PrivacyKey; label: string }

type Section = { title: string; description?: string; fields: FieldDef[] }

const SECTIONS: Section[] = [
  {
    title: "Friends",
    fields: [
      { key: "friendsCount", label: "Friend count" },
      { key: "friendsList", label: "Friends list" },
    ],
  },
  {
    title: "Followers",
    fields: [
      { key: "followersCount", label: "Follower count" },
      { key: "followersList", label: "Followers list" },
    ],
  },
  {
    title: "Following",
    fields: [
      { key: "followingCount", label: "Following count" },
      { key: "followingList", label: "Following list" },
    ],
  },
  {
    title: "Activity",
    description: "Controls Online and last seen in messages.",
    fields: [{ key: "lastSeen", label: "Last seen & online" }],
  },
  {
    title: "Interactions",
    fields: [
      { key: "whoCanMessage", label: "Who can message you" },
      { key: "whoCanComment", label: "Who can comment on your posts" },
      { key: "whoCanMention", label: "Who can mention you" },
    ],
  },
]

const PrivacySettingsForm = () => {
  const theme = useTheme()
  const { success, error: toastError } = useToast()
  const [initial, setInitial] = useState<PrivacySettings>(DEFAULT_PRIVACY)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | undefined>()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const { data } = await api.get<{ privacy: PrivacySettings }>("/users/me/privacy")
        if (cancelled) return
        setInitial(normalizePrivacy(data.privacy))
        setLoadError(undefined)
      } catch (err: unknown) {
        if (cancelled) return
        setLoadError(getErrorMessage(err, "Could not load privacy settings"))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }} role="status">
        <CircularProgress size={32} />
      </Box>
    )
  }

  if (loadError) {
    return (
      <Typography color="error" sx={{ mb: 2 }}>
        {loadError}
      </Typography>
    )
  }

  return (
    <Formik
      initialValues={initial}
      enableReinitialize
      validationSchema={privacySettingsSchema}
      onSubmit={async (values, { setSubmitting, resetForm }) => {
        try {
          const { data } = await api.patch<{ privacy: PrivacySettings }>("/users/me/privacy", values)
          const next = normalizePrivacy(data.privacy)
          setInitial(next)
          resetForm({ values: next })
          success("Privacy settings saved")
        } catch (err: unknown) {
          toastError(getErrorMessage(err, "Could not save privacy settings"))
        } finally {
          setSubmitting(false)
        }
      }}
    >
      {({ values, handleSubmit, setFieldValue, dirty, isSubmitting }) => (
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Typography sx={{ color: "text.secondary", mb: 2, lineHeight: 1.5 }}>
            Choose who can see your social graph and interact with you. You always see your own
            information.
          </Typography>

          {SECTIONS.map(section => (
            <Box
              key={section.title}
              sx={{
                mb: 2.5,
                p: 2,
                borderRadius: 2,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: "background.alt",
              }}
            >
              <Typography
                variant="subtitle1"
                sx={{ fontWeight: 700, mb: section.description ? 0.5 : 1.25 }}
              >
                {section.title}
              </Typography>
              {section.description ? (
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.25 }}>
                  {section.description}
                </Typography>
              ) : null}
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                {section.fields.map(field => (
                  <FormControl key={field.key} fullWidth size="small">
                    <InputLabel id={`privacy-${field.key}-label`}>{field.label}</InputLabel>
                    <Select
                      labelId={`privacy-${field.key}-label`}
                      id={`privacy-${field.key}`}
                      label={field.label}
                      value={values[field.key]}
                      onChange={e =>
                        void setFieldValue(field.key, e.target.value as PrivacyAudience)
                      }
                    >
                      {PRIVACY_AUDIENCES.map(audience => (
                        <MenuItem key={audience} value={audience}>
                          {PRIVACY_AUDIENCE_LABELS[audience]}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                ))}
              </Box>
            </Box>
          ))}

          <Button
            type="submit"
            variant="contained"
            disabled={!dirty || isSubmitting}
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            {isSubmitting ? "Saving…" : "Save privacy settings"}
          </Button>
        </Box>
      )}
    </Formik>
  )
}

export default PrivacySettingsForm
