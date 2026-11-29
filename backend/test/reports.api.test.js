import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"

import request from "supertest"

import Post from "../models/Post.js"
import Report from "../models/Report.js"

import { authHeader, getApp, registerUser, startTestApp, stopTestApp, VALID_PASSWORD } from "./helpers.js"

describe("reports + soft-hide moderation API", () => {
  let adminToken
  let userToken
  let otherToken
  let userId
  let otherId
  let postId
  let commentId

  before(async () => {
    process.env.ADMIN_EMAILS = "reports-admin@example.com"
    await startTestApp()

    const adminReg = await registerUser({
      email: "reports-admin@example.com",
      firstName: "Rep",
      lastName: "Admin",
      password: VALID_PASSWORD,
    })
    assert.equal(adminReg.res.status, 201)
    const adminLogin = await request(getApp())
      .post("/auth/login")
      .send({ email: "reports-admin@example.com", password: VALID_PASSWORD })
    assert.equal(adminLogin.status, 200)
    adminToken = adminLogin.body.accessToken

    const user = await registerUser({
      email: "reporter@example.com",
      firstName: "Re",
      lastName: "Porter",
      password: VALID_PASSWORD,
    })
    assert.equal(user.res.status, 201)
    userToken = user.res.body.accessToken
    userId = user.res.body.user._id

    const other = await registerUser({
      email: "reported@example.com",
      firstName: "Tar",
      lastName: "Get",
      password: VALID_PASSWORD,
    })
    assert.equal(other.res.status, 201)
    otherToken = other.res.body.accessToken
    otherId = other.res.body.user._id

    const post = await request(getApp())
      .post("/posts")
      .set(authHeader(otherToken))
      .send({ description: "Reportable post content" })
    assert.equal(post.status, 201)
    postId = post.body.post._id

    const comment = await request(getApp())
      .post(`/posts/${postId}/comments`)
      .set(authHeader(otherToken))
      .send({ text: "Reportable comment" })
    assert.equal(comment.status, 201)
    commentId = comment.body.updatedPost.comments[0]._id
  })

  after(async () => {
    await stopTestApp()
    delete process.env.ADMIN_EMAILS
  })

  it("rejects unauthenticated report create", async () => {
    const res = await request(getApp()).post("/reports").send({
      targetType: "post",
      postId,
      reason: "spam",
    })
    assert.equal(res.status, 401)
  })

  it("rejects self-report on a post", async () => {
    const res = await request(getApp())
      .post("/reports")
      .set(authHeader(otherToken))
      .send({ targetType: "post", postId, reason: "spam" })
    assert.equal(res.status, 400)
  })

  it("creates a post report and blocks duplicate open reports", async () => {
    const res = await request(getApp())
      .post("/reports")
      .set(authHeader(userToken))
      .send({ targetType: "post", postId, reason: "spam" })
    assert.equal(res.status, 201, JSON.stringify(res.body))
    assert.equal(res.body.report.status, "open")

    const dup = await request(getApp())
      .post("/reports")
      .set(authHeader(userToken))
      .send({ targetType: "post", postId, reason: "harassment" })
    assert.equal(dup.status, 409)
  })

  it("creates comment and user reports", async () => {
    const commentReport = await request(getApp())
      .post("/reports")
      .set(authHeader(userToken))
      .send({ targetType: "comment", postId, commentId, reason: "bullying" })
    assert.equal(commentReport.status, 201, JSON.stringify(commentReport.body))

    const userReport = await request(getApp())
      .post("/reports")
      .set(authHeader(userToken))
      .send({ targetType: "user", userId: otherId, reason: "fake_account" })
    assert.equal(userReport.status, 201, JSON.stringify(userReport.body))
  })

  it("lists open reports for admin and resolves hide_post", async () => {
    const list = await request(getApp())
      .get("/admin/reports")
      .query({ status: "open", targetType: "post" })
      .set(authHeader(adminToken))
    assert.equal(list.status, 200)
    assert.ok(list.body.reports.length >= 1)
    const reportId = list.body.reports[0]._id

    const resolve = await request(getApp())
      .patch(`/admin/reports/${reportId}`)
      .set(authHeader(adminToken))
      .send({ action: "hide_post", moderatorNote: "spam ring" })
    assert.equal(resolve.status, 200, JSON.stringify(resolve.body))
    assert.equal(resolve.body.report.status, "actioned")

    const hidden = await Post.findById(postId)
    assert.equal(hidden.isHiddenByAdmin, true)

    const memberGet = await request(getApp()).get(`/posts/${postId}`).set(authHeader(userToken))
    assert.equal(memberGet.status, 404)

    const adminGet = await request(getApp()).get(`/posts/${postId}`).set(authHeader(adminToken))
    assert.equal(adminGet.status, 200)

    const feed = await request(getApp()).get("/posts").set(authHeader(userToken))
    assert.equal(feed.status, 200)
    assert.ok(!feed.body.posts.some(p => String(p._id) === String(postId)))
  })

  it("lists taken-down posts and restores them", async () => {
    const list = await request(getApp())
      .get("/admin/taken-down/posts")
      .set(authHeader(adminToken))
    assert.equal(list.status, 200)
    assert.ok(list.body.posts.some(p => String(p._id) === String(postId)))

    const restore = await request(getApp())
      .post(`/admin/posts/${postId}/restore`)
      .set(authHeader(adminToken))
    assert.equal(restore.status, 200)

    const memberGet = await request(getApp()).get(`/posts/${postId}`).set(authHeader(userToken))
    assert.equal(memberGet.status, 200)
  })

  it("admin soft-hides a comment and can restore it", async () => {
    // Fresh post+comment so prior hide does not interfere
    const post = await request(getApp())
      .post("/posts")
      .set(authHeader(otherToken))
      .send({ description: "Comment hide host" })
    assert.equal(post.status, 201)
    const pid = post.body.post._id
    const comment = await request(getApp())
      .post(`/posts/${pid}/comments`)
      .set(authHeader(otherToken))
      .send({ text: "Hide me" })
    assert.equal(comment.status, 201)
    const cid = comment.body.updatedPost.comments[0]._id

    const hide = await request(getApp())
      .delete(`/posts/${pid}/comments/${cid}`)
      .set(authHeader(adminToken))
    assert.equal(hide.status, 200)
    assert.equal(hide.body.hidden, true)

    const memberView = await request(getApp()).get(`/posts/${pid}`).set(authHeader(userToken))
    assert.equal(memberView.status, 200)
    assert.ok(!memberView.body.comments.some(c => String(c._id) === String(cid)))

    const taken = await request(getApp())
      .get("/admin/taken-down/comments")
      .set(authHeader(adminToken))
    assert.equal(taken.status, 200)
    assert.ok(taken.body.comments.some(c => String(c._id) === String(cid)))

    const restore = await request(getApp())
      .post(`/admin/posts/${pid}/comments/${cid}/restore`)
      .set(authHeader(adminToken))
    assert.equal(restore.status, 200)

    const after = await request(getApp()).get(`/posts/${pid}`).set(authHeader(userToken))
    assert.ok(after.body.comments.some(c => String(c._id) === String(cid)))
  })

  it("lists dismissed reports and status=all includes them", async () => {
    const create = await request(getApp())
      .post("/reports")
      .set(authHeader(userToken))
      .send({ targetType: "user", userId: otherId, reason: "scam" })
    // May already have an open user report from earlier - use a fresh reason path via post if 409
    let reportId = create.body?.report?._id
    if (create.status === 409) {
      const openList = await request(getApp())
        .get("/admin/reports")
        .query({ status: "open", targetType: "user" })
        .set(authHeader(adminToken))
      assert.ok(openList.body.reports.length >= 1)
      reportId = openList.body.reports[0]._id
    } else {
      assert.equal(create.status, 201, JSON.stringify(create.body))
    }

    const dismiss = await request(getApp())
      .patch(`/admin/reports/${reportId}`)
      .set(authHeader(adminToken))
      .send({ action: "dismiss" })
    assert.equal(dismiss.status, 200)

    const dismissed = await request(getApp())
      .get("/admin/reports")
      .query({ status: "dismissed" })
      .set(authHeader(adminToken))
    assert.equal(dismissed.status, 200)
    assert.ok(dismissed.body.reports.some(r => String(r._id) === String(reportId)))

    const all = await request(getApp())
      .get("/admin/reports")
      .query({ status: "all" })
      .set(authHeader(adminToken))
    assert.equal(all.status, 200)
    assert.ok(all.body.reports.some(r => String(r._id) === String(reportId)))
    assert.ok(all.body.reports.some(r => r.status === "dismissed"))
  })

  it("includes reportsOpen on admin summary", async () => {
    await Report.create({
      reporterId: userId,
      targetType: "user",
      targetKey: `user:::${otherId}-extra`,
      targetUserId: otherId,
      reason: "spam",
      status: "open",
      previewText: "extra open",
    })
    const summary = await request(getApp()).get("/admin/summary").set(authHeader(adminToken))
    assert.equal(summary.status, 200)
    assert.ok(typeof summary.body.reportsOpen === "number")
    assert.ok(summary.body.reportsOpen >= 1)
    assert.ok(typeof summary.body.postsHidden === "number")
    assert.ok(summary.body.reportsByStatus.open >= 1)
    assert.ok(summary.body.reportsByTargetType.user >= 1)
    assert.ok(summary.body.reportsByReason.some(r => r.reason === "spam" && r.count >= 1))
    assert.ok(summary.body.activity.every(d => typeof d.reports === "number"))
  })

  it("owner hard-deletes a post (not listed in taken-down)", async () => {
    const post = await request(getApp())
      .post("/posts")
      .set(authHeader(otherToken))
      .send({ description: "Owner will delete" })
    assert.equal(post.status, 201)
    const pid = post.body.post._id

    const del = await request(getApp()).delete(`/posts/${pid}`).set(authHeader(otherToken))
    assert.equal(del.status, 200)
    assert.equal(del.body.hidden, undefined)

    const gone = await Post.findById(pid)
    assert.equal(gone, null)

    const taken = await request(getApp())
      .get("/admin/taken-down/posts")
      .set(authHeader(adminToken))
    assert.ok(!taken.body.posts.some(p => String(p._id) === String(pid)))
  })
})
