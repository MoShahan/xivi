import { describe, expect, it } from "vitest"

import { reportContentSchema, reportReasonLabel } from "./reportContent"

describe("reportContentSchema", () => {
  it("accepts a preset reason without custom text", async () => {
    await expect(
      reportContentSchema.validate({ reason: "spam", customReason: "" })
    ).resolves.toMatchObject({ reason: "spam" })
    await expect(
      reportContentSchema.validate({ reason: "harassment", customReason: "" })
    ).resolves.toMatchObject({ reason: "harassment" })
  })

  it("requires a reason", async () => {
    await expect(reportContentSchema.validate({ reason: "", customReason: "" })).rejects.toBeTruthy()
  })

  it("requires custom text when reason is other", async () => {
    await expect(
      reportContentSchema.validate({ reason: "other", customReason: "   " })
    ).rejects.toBeTruthy()
    await expect(
      reportContentSchema.validate({ reason: "other", customReason: "wrongful content" })
    ).resolves.toMatchObject({
      reason: "other",
      customReason: "wrongful content",
    })
  })
})

describe("reportReasonLabel", () => {
  it("returns the preset label or custom other text", () => {
    expect(reportReasonLabel("spam")).toBe("Spam")
    expect(reportReasonLabel("other", "too pushy")).toBe("too pushy")
    expect(reportReasonLabel("other", "")).toBe("Other")
  })
})
