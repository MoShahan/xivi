import { describe, expect, it } from "vitest"

import { notificationTypeKind, notificationTypeLabel } from "./notifications"

describe("notificationTypeKind", () => {
  it("maps likes to the heart badge", () => {
    expect(notificationTypeKind("post_like")).toBe("like")
    expect(notificationTypeKind("comment_like")).toBe("like")
  })

  it("maps comments and friend events", () => {
    expect(notificationTypeKind("comment")).toBe("comment")
    expect(notificationTypeKind("mention")).toBe("mention")
    expect(notificationTypeKind("friend_request")).toBe("friend_request")
    expect(notificationTypeKind("friend_accept")).toBe("friend")
    expect(notificationTypeKind("friend")).toBe("friend")
  })

  it("maps admin moderation removals", () => {
    expect(notificationTypeKind("admin_post_delete")).toBe("moderation")
    expect(notificationTypeKind("admin_comment_hide")).toBe("moderation")
  })
})

describe("notificationTypeLabel", () => {
  it("returns a short glance label for each type", () => {
    expect(notificationTypeLabel("post_like")).toBe("Post like")
    expect(notificationTypeLabel("comment")).toBe("Comment")
    expect(notificationTypeLabel("mention")).toBe("Mention")
    expect(notificationTypeLabel("friend_request")).toBe("Friend request")
    expect(notificationTypeLabel("friend_accept")).toBe("Friend")
    expect(notificationTypeLabel("admin_post_delete")).toBe("Moderation")
    expect(notificationTypeLabel("admin_comment_hide")).toBe("Moderation")
  })
})
