import type { ObjectSchema } from "yup"
import * as yup from "yup"

export const CUSTOM_REASON_MAX = 200

export type ReportReason =
  | "spam"
  | "harassment"
  | "bullying"
  | "hate_speech"
  | "violence"
  | "sexual_content"
  | "impersonation"
  | "fake_account"
  | "scam"
  | "misinformation"
  | "other"

export type ReportTargetType = "post" | "comment" | "user"

export const REPORT_REASON_OPTIONS: { value: ReportReason; label: string }[] = [
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Harassment" },
  { value: "bullying", label: "Bullying" },
  { value: "hate_speech", label: "Hate speech" },
  { value: "violence", label: "Violence or threats" },
  { value: "sexual_content", label: "Sexual or NSFW content" },
  { value: "impersonation", label: "Pretending to be someone else" },
  { value: "fake_account", label: "Fake account" },
  { value: "scam", label: "Scam or fraud" },
  { value: "misinformation", label: "Misinformation" },
  { value: "other", label: "Other" },
]

const REPORT_REASON_VALUES = new Set<string>(REPORT_REASON_OPTIONS.map(option => option.value))

export type ReportFormValues = {
  reason: ReportReason | ""
  customReason: string
}

export const reportContentSchema: ObjectSchema<ReportFormValues> = yup.object({
  reason: yup
    .mixed<ReportReason | "">()
    .defined()
    .test("reason-required", "Choose a reason", value => REPORT_REASON_VALUES.has(value || "")),
  customReason: yup
    .string()
    .defined()
    .trim()
    .when("reason", {
      is: "other",
      then: schema =>
        schema
          .required("Please describe why you are reporting this")
          .max(CUSTOM_REASON_MAX, `Must be ${CUSTOM_REASON_MAX} characters or fewer`),
      otherwise: schema => schema.max(CUSTOM_REASON_MAX),
    }),
})

export function reportReasonLabel(reason?: string, customReason?: string): string {
  if (reason === "other") {
    const custom = (customReason || "").trim()
    return custom || "Other"
  }
  return REPORT_REASON_OPTIONS.find(option => option.value === reason)?.label || "Report"
}

export function reportTargetLabel(targetType: ReportTargetType): string {
  if (targetType === "post") return "post"
  if (targetType === "comment") return "comment"
  return "profile"
}
