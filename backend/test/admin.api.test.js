import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"

import request from "supertest"

import Notification from "../models/Notification.js"
import Post from "../models/Post.js"

import { authHeader, getApp, registerUser, startTestApp, stopTestApp, VALID_PASSWORD } from "./helpers.js"

describe("admin moderation API", () => {
  let adminToken
  let userToken
  let userId
  let postId
  let commentId

  before(async () => {
    process.env.ADMIN_EMAILS = "admin-test@example.com"
    await startTestApp()

    const adminReg = await registerUser({
      email: "admin-test@example.com",
      firstName: "Ada",
      lastName: "Admin",
      password: VALID_PASSWORD,
    })
    assert.equal(adminReg.res.status, 201, JSON.stringify(adminReg.res.body))
    assert.equal(adminReg.res.body.user.role || "user", "user")
    // A11: allowlist promotes on password login, not register
    const adminLogin = await request(getApp())
      .post("/auth/login")
      .send({ email: "admin-test@example.com", password: VALID_PASSWORD })
    assert.equal(adminLogin.status, 200)
    assert.equal(adminLogin.body.user.role, "admin")
    adminToken = adminLogin.body.accessToken

    const user = await registerUser({
      email: "member-test@example.com",
      firstName: "Mem",
      lastName: "Ber",
      password: VALID_PASSWORD,
    })
    assert.equal(user.res.status, 201)
    assert.equal(user.res.body.user.role || "user", "user")
    userToken = user.res.body.accessToken
    userId = user.res.body.user._id

    const post = await request(getApp())
      .post("/posts")
      .set(authHeader(userToken))
      .send({ description: "Please moderate me" })
    assert.equal(post.status, 201)
    postId = post.body.post._id

    const comment = await request(getApp())
      .post(`/posts/${postId}/comments`)
      .set(authHeader(userToken))
      .send({ text: "A comment" })
    assert.equal(comment.status, 201)
    commentId = comment.body.updatedPost.comments[0]._id
  })

  after(async () => {
    await stopTestApp()
    delete process.env.ADMIN_EMAILS
  })

  it("allows admin to soft-hide another user's comment and post", async () => {
    const delComment = await request(getApp())
      .delete(`/posts/${postId}/comments/${commentId}`)
      .set(authHeader(adminToken))
    assert.equal(delComment.status, 200, JSON.stringify(delComment.body))
    assert.equal(delComment.body.hidden, true)

    const delPost = await request(getApp()).delete(`/posts/${postId}`).set(authHeader(adminToken))
    assert.equal(delPost.status, 200)
    assert.equal(delPost.body.hidden, true)

    // createNotification is fire-and-forget; give it a brief tick.
    await new Promise(r => setTimeout(r, 50))
    const notes = await Notification.find({
      recipient: userId,
      type: "admin_post_delete",
    }).lean()
    assert.ok(notes.length >= 1)
    assert.equal(notes[0].postId, null)

    const commentNotes = await Notification.find({
      recipient: userId,
      type: "admin_comment_hide",
    }).lean()
    assert.ok(commentNotes.length >= 1)
  })

  it("forbids non-admin from deactivating users", async () => {
    const res = await request(getApp())
      .post(`/users/${userId}/deactivate`)
      .set(authHeader(userToken))
    assert.equal(res.status, 403)
  })

  it("lets admin deactivate a user and blocks their login", async () => {
    const other = await registerUser({
      email: "to-ban@example.com",
      firstName: "Ban",
      lastName: "Meplease",
      password: VALID_PASSWORD,
    })
    assert.equal(other.res.status, 201)
    const banId = other.res.body.user._id

    const deactivated = await request(getApp())
      .post(`/users/${banId}/deactivate`)
      .set(authHeader(adminToken))
    assert.equal(deactivated.status, 200)
    assert.equal(deactivated.body.user.isActive, false)

    const login = await request(getApp())
      .post("/auth/login")
      .send({ email: "to-ban@example.com", password: VALID_PASSWORD })
    assert.equal(login.status, 403)
  })

  it("forbids non-admin from admin panel endpoints", async () => {
    for (const path of ["/admin/summary", "/admin/users", "/admin/posts", "/admin/media"]) {
      const res = await request(getApp())
        .get(path)
        .query(path === "/admin/media" ? { kind: "image" } : {})
        .set(authHeader(userToken))
      assert.equal(res.status, 403, path)
    }
  })

  it("requires auth for admin panel endpoints", async () => {
    const res = await request(getApp()).get("/admin/summary")
    assert.equal(res.status, 401)
  })

  it("returns admin summary for admin", async () => {
    const fresh = await request(getApp())
      .post("/posts")
      .set(authHeader(userToken))
      .send({ description: "Summary seed post" })
    assert.equal(fresh.status, 201)
    await request(getApp())
      .post(`/posts/${fresh.body.post._id}/comments`)
      .set(authHeader(userToken))
      .send({ text: "Summary seed comment" })

    const res = await request(getApp()).get("/admin/summary").set(authHeader(adminToken))
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.ok(res.body.usersTotal >= 2)
    assert.ok(res.body.postsTotal >= 1)
    assert.ok(res.body.commentsTotal >= 1)
    assert.ok(typeof res.body.commentsHidden === "number")
    assert.ok(res.body.reportsByStatus)
    assert.equal(typeof res.body.reportsByStatus.open, "number")
    assert.equal(typeof res.body.reportsByStatus.dismissed, "number")
    assert.equal(typeof res.body.reportsByStatus.actioned, "number")
    assert.ok(res.body.reportsByTargetType)
    assert.equal(typeof res.body.reportsByTargetType.post, "number")
    assert.ok(Array.isArray(res.body.reportsByReason))
    assert.ok(Array.isArray(res.body.activity))
    assert.equal(res.body.activity.length, 14)
    assert.equal(typeof res.body.activity[0].reports, "number")
    assert.ok(res.body.generatedAt)
  })

  it("lists users for admin including email and status filters", async () => {
    const res = await request(getApp())
      .get("/admin/users")
      .query({ q: "member-test", status: "active" })
      .set(authHeader(adminToken))
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.ok(Array.isArray(res.body.users))
    assert.ok(res.body.users.length >= 1)
    const row = res.body.users.find(u => u.email === "member-test@example.com")
    assert.ok(row)
    assert.equal(row.isActive, true)
    assert.ok(Object.prototype.hasOwnProperty.call(row, "email"))

    const deactivated = await request(getApp())
      .get("/admin/users")
      .query({ status: "deactivated" })
      .set(authHeader(adminToken))
    assert.equal(deactivated.status, 200)
    assert.ok(deactivated.body.users.every(u => u.isActive === false))
  })

  it("sorts admin users by name and createdAt", async () => {
    const byNameAsc = await request(getApp())
      .get("/admin/users")
      .query({ sort: "name", order: "asc", limit: 30 })
      .set(authHeader(adminToken))
    assert.equal(byNameAsc.status, 200, JSON.stringify(byNameAsc.body))
    assert.equal(byNameAsc.body.sort, "name")
    assert.equal(byNameAsc.body.order, "asc")
    const names = byNameAsc.body.users.map(u => `${u.lastName} ${u.firstName}`.toLowerCase())
    const sorted = [...names].sort((a, b) => a.localeCompare(b))
    assert.deepEqual(names, sorted)

    const byNewest = await request(getApp())
      .get("/admin/users")
      .query({ sort: "createdAt", order: "desc", limit: 30 })
      .set(authHeader(adminToken))
    assert.equal(byNewest.status, 200)
    assert.equal(byNewest.body.sort, "createdAt")
    assert.equal(byNewest.body.order, "desc")
    const times = byNewest.body.users.map(u => new Date(u.createdAt).getTime())
    for (let i = 1; i < times.length; i++) {
      assert.ok(times[i - 1] >= times[i])
    }
  })

  it("lists posts for admin", async () => {
    const created = await request(getApp())
      .post("/posts")
      .set(authHeader(userToken))
      .send({ description: "Admin list unique phrase xyz" })
    assert.equal(created.status, 201)

    const res = await request(getApp())
      .get("/admin/posts")
      .query({ q: "unique phrase xyz" })
      .set(authHeader(adminToken))
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.ok(res.body.posts.length >= 1)
    assert.equal(res.body.posts[0].description.includes("unique phrase xyz"), true)
    assert.ok(Object.prototype.hasOwnProperty.call(res.body.posts[0], "likeCount"))
    assert.ok(Object.prototype.hasOwnProperty.call(res.body.posts[0], "commentCount"))
  })

  it("sorts admin posts by likes", async () => {
    const low = await request(getApp())
      .post("/posts")
      .set(authHeader(userToken))
      .send({ description: "Low likes sort post" })
    assert.equal(low.status, 201)
    const high = await request(getApp())
      .post("/posts")
      .set(authHeader(userToken))
      .send({ description: "High likes sort post" })
    assert.equal(high.status, 201)
    const like = await request(getApp())
      .patch(`/posts/${high.body.post._id}/like`)
      .set(authHeader(adminToken))
    assert.equal(like.status, 200)

    const res = await request(getApp())
      .get("/admin/posts")
      .query({ sort: "likes", order: "desc", limit: 30 })
      .set(authHeader(adminToken))
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.equal(res.body.sort, "likes")
    assert.equal(res.body.order, "desc")
    assert.ok(res.body.posts.length >= 2)
    for (let i = 1; i < res.body.posts.length; i++) {
      assert.ok(res.body.posts[i - 1].likeCount >= res.body.posts[i].likeCount)
    }
  })

  it("lists admin media images and stubs other kinds", async () => {
    const seeded = await Post.create({
      userId,
      description: "Media gallery seed",
      url: "https://ik.imagekit.io/xivi-test/posts/seed.jpg",
      likes: {},
      comments: [],
    })

    const missingKind = await request(getApp()).get("/admin/media").set(authHeader(adminToken))
    assert.equal(missingKind.status, 400)

    const unauth = await request(getApp()).get("/admin/media").query({ kind: "image" })
    assert.equal(unauth.status, 401)

    const images = await request(getApp())
      .get("/admin/media")
      .query({ kind: "image", status: "visible" })
      .set(authHeader(adminToken))
    assert.equal(images.status, 200, JSON.stringify(images.body))
    assert.equal(images.body.kind, "image")
    assert.equal(images.body.status, "visible")
    assert.ok(Array.isArray(images.body.items))
    const row = images.body.items.find(i => String(i._id) === String(seeded._id))
    assert.ok(row)
    assert.equal(row.mediaKind, "image")
    assert.ok(row.url.includes("seed.jpg"))
    assert.equal(row.isHiddenByAdmin, false)

    const video = await request(getApp())
      .get("/admin/media")
      .query({ kind: "video" })
      .set(authHeader(adminToken))
    assert.equal(video.status, 200)
    assert.deepEqual(video.body.items, [])
    assert.equal(video.body.hasMore, false)

    await request(getApp()).delete(`/posts/${seeded._id}`).set(authHeader(adminToken))

    const hidden = await request(getApp())
      .get("/admin/media")
      .query({ kind: "image", status: "hidden" })
      .set(authHeader(adminToken))
    assert.equal(hidden.status, 200)
    assert.ok(hidden.body.items.some(i => String(i._id) === String(seeded._id)))

    const visibleAfterHide = await request(getApp())
      .get("/admin/media")
      .query({ kind: "image", status: "visible" })
      .set(authHeader(adminToken))
    assert.equal(visibleAfterHide.status, 200)
    assert.ok(!visibleAfterHide.body.items.some(i => String(i._id) === String(seeded._id)))
  })
})
