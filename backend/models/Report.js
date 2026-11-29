import mongoose from "mongoose"

const Schema = mongoose.Schema

export const REPORT_REASONS = [
  "spam",
  "harassment",
  "bullying",
  "hate_speech",
  "violence",
  "sexual_content",
  "impersonation",
  "fake_account",
  "scam",
  "misinformation",
  "other",
]

export const REPORT_TARGET_TYPES = ["post", "comment", "user"]

export const REPORT_STATUSES = ["open", "dismissed", "actioned"]

export const REPORT_RESOLUTION_ACTIONS = ["dismiss", "hide_post", "hide_comment", "deactivate_user"]

export const CUSTOM_REASON_MAX = 200
export const PREVIEW_TEXT_MAX = 280

const ReportSchema = new Schema(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetType: { type: String, enum: REPORT_TARGET_TYPES, required: true },
    /** Stable unique key for open-report dedupe: type:postId:commentId:userId */
    targetKey: { type: String, required: true },
    targetPostId: { type: Schema.Types.ObjectId, ref: "Post", default: null },
    targetCommentId: { type: String, default: null },
    /** Reported subject (content author or profile user). */
    targetUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    customReason: { type: String, default: "", maxlength: CUSTOM_REASON_MAX },
    previewText: { type: String, default: "", maxlength: PREVIEW_TEXT_MAX },
    previewImageUrl: { type: String, default: "" },
    status: { type: String, enum: REPORT_STATUSES, default: "open", index: true },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resolvedAt: { type: Date, default: null },
    moderatorNote: { type: String, default: "", maxlength: 500 },
    resolutionAction: { type: String, enum: REPORT_RESOLUTION_ACTIONS, default: null },
  },
  { timestamps: true }
)

ReportSchema.index(
  { reporterId: 1, targetKey: 1 },
  { unique: true, partialFilterExpression: { status: "open" } }
)
ReportSchema.index({ status: 1, createdAt: -1 })
ReportSchema.index({ targetType: 1, targetPostId: 1, targetCommentId: 1 })
ReportSchema.index({ targetUserId: 1, status: 1 })

const Report = mongoose.model("Report", ReportSchema)

export default Report
