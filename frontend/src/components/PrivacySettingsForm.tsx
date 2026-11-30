"use client"

import { useEffect, useId, useState } from "react"
import { LockOutlined, PeopleAltOutlined, PublicOutlined } from "@mui/icons-material"
import { Box, Button, CircularProgress, Typography, useTheme } from "@mui/material"
import { alpha } from "@mui/material/styles"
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

const AUDIENCE_META: Record<
  PrivacyAudience,
  { label: string; Icon: typeof PublicOutlined }
> = {
  everyone: {
    label: PRIVACY_AUDIENCE_LABELS.everyone,
    Icon: PublicOutlined,
  },
  followers: {
    label: PRIVACY_AUDIENCE_LABELS.followers,
    Icon: PeopleAltOutlined,
  },
  only_me: {
    label: PRIVACY_AUDIENCE_LABELS.only_me,
    Icon: LockOutlined,
  },
}

const HELPER_BY_KEY: Record<PrivacyKey, Record<PrivacyAudience, string>> = {
  friendsCount: {
    everyone: "Everyone can see how many friends you have",
    followers: "Only people who follow you can see your friend count",
    only_me: "Nobody else can see your friend count",
  },
  friendsList: {
    everyone: "Everyone can open and browse your friends list",
    followers: "Only people who follow you can open your friends list",
    only_me: "Nobody else can open your friends list",
  },
  followersCount: {
    everyone: "Everyone can see how many followers you have",
    followers: "Only people who follow you can see your follower count",
    only_me: "Nobody else can see your follower count",
  },
  followersList: {
    everyone: "Everyone can open and browse your followers list",
    followers: "Only people who follow you can open your followers list",
    only_me: "Nobody else can open your followers list",
  },
  followingCount: {
    everyone: "Everyone can see how many people you follow",
    followers: "Only people who follow you can see your following count",
    only_me: "Nobody else can see your following count",
  },
  followingList: {
    everyone: "Everyone can open and browse who you follow",
    followers: "Only people who follow you can see who you follow",
    only_me: "Nobody else can see who you follow",
  },
  lastSeen: {
    everyone: "Everyone in your chats can see when you were last online",
    followers: "Only people who follow you can see your last seen status",
    only_me: "Your online and last seen status stay hidden from others",
  },
  whoCanMessage: {
    everyone: "Anyone can start a new chat with you",
    followers: "Only people who follow you can start a new chat with you",
    only_me: "Nobody else can start a new chat with you",
  },
  whoCanComment: {
    everyone: "Anyone can comment on your posts",
    followers: "Only people who follow you can comment on your posts",
    only_me: "Only you can comment on your own posts",
  },
  whoCanMention: {
    everyone: "Anyone can @mention you in posts and comments",
    followers: "Only people who follow you can @mention you",
    only_me: "Nobody else can @mention you",
  },
}

function audienceHelperText(key: PrivacyKey, audience: PrivacyAudience): string {
  return HELPER_BY_KEY[key][audience]
}

type AudiencePickerProps = {
  fieldKey: PrivacyKey
  label: string
  value: PrivacyAudience
  onChange: (next: PrivacyAudience) => void
}

const AudiencePicker = ({ fieldKey, label, value, onChange }: AudiencePickerProps) => {
  const theme = useTheme()
  const labelId = useId()
  const helperId = useId()
  const brand = theme.palette.primary.main
  const isDark = theme.palette.mode === "dark"
  const helper = audienceHelperText(fieldKey, value)

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
        py: 0.85,
        borderBottom: `1px solid ${theme.palette.divider}`,
        "&:last-child": { borderBottom: 0, pb: 0 },
        "&:first-of-type": { pt: 0 },
      }}
    >
      <Box sx={{ minWidth: 0, flex: 1, pr: 0.5 }}>
        <Typography id={labelId} sx={{ fontWeight: 600, fontSize: "0.875rem", lineHeight: 1.3 }}>
          {label}
        </Typography>
        <Typography
          id={helperId}
          sx={{
            mt: 0.2,
            fontSize: "0.72rem",
            lineHeight: 1.35,
            color: "text.secondary",
          }}
        >
          {helper}
        </Typography>
      </Box>

      <Box
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={helperId}
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.35, flexShrink: 0 }}
      >
        {PRIVACY_AUDIENCES.map(audience => {
          const meta = AUDIENCE_META[audience]
          const selected = value === audience
          return (
            <Box
              key={audience}
              component="button"
              type="button"
              role="radio"
              id={`privacy-${fieldKey}-${audience}`}
              aria-checked={selected}
              aria-label={meta.label}
              title={meta.label}
              onClick={() => onChange(audience)}
              sx={{
                appearance: "none",
                border: 0,
                m: 0,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 30,
                height: 30,
                borderRadius: "50%",
                color: selected ? brand : theme.palette.neutral.medium,
                bgcolor: selected
                  ? alpha(brand, isDark ? 0.18 : 0.12)
                  : "transparent",
                transition: "background-color 0.15s ease, color 0.15s ease",
                "&:hover": {
                  color: selected ? brand : theme.palette.neutral.dark,
                  bgcolor: selected
                    ? alpha(brand, isDark ? 0.22 : 0.16)
                    : isDark
                      ? alpha(theme.palette.common.white, 0.06)
                      : alpha(theme.palette.common.black, 0.04),
                },
                "&:focus-visible": {
                  outline: `2px solid ${brand}`,
                  outlineOffset: 1,
                },
              }}
            >
              <meta.Icon sx={{ fontSize: "1rem" }} aria-hidden />
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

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
          <Typography sx={{ color: "text.secondary", mb: 1.25, lineHeight: 1.5 }}>
            Choose who can see your social graph and interact with you. You always see your own
            information.
          </Typography>

          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 1.25,
              mb: 2,
              color: "text.secondary",
            }}
          >
            {PRIVACY_AUDIENCES.map(audience => {
              const meta = AUDIENCE_META[audience]
              return (
                <Box
                  key={audience}
                  sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
                >
                  <meta.Icon sx={{ fontSize: "0.9rem" }} aria-hidden />
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 600 }}>{meta.label}</Typography>
                </Box>
              )
            })}
          </Box>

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
                sx={{ fontWeight: 700, mb: section.description ? 0.5 : 0.75 }}
              >
                {section.title}
              </Typography>
              {section.description ? (
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 0.75 }}>
                  {section.description}
                </Typography>
              ) : null}
              <Box>
                {section.fields.map(field => (
                  <AudiencePicker
                    key={field.key}
                    fieldKey={field.key}
                    label={field.label}
                    value={values[field.key]}
                    onChange={next => void setFieldValue(field.key, next)}
                  />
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
            {isSubmitting ? "Saving..." : "Save privacy settings"}
          </Button>
        </Box>
      )}
    </Formik>
  )
}

export default PrivacySettingsForm
