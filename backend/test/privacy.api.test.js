import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"

import request from "supertest"

import { authHeader, getApp, registerUser, startTestApp, stopTestApp } from "./helpers.js"

describe("privacy settings API", () => {
  let tokenA
  let tokenB
  let tokenC
  let idA
  let idB
  let idC

  before(async () => {
    await startTestApp()
    const a = await registerUser({
      email: "priv-a@example.com",
      firstName: "Ada",
      lastName: "Owner",
    })
    const b = await registerUser({
      email: "priv-b@example.com",
      firstName: "Bob",
      lastName: "Viewer",
    })
    const c = await registerUser({
      email: "priv-c@example.com",
      firstName: "Cara",
      lastName: "Follower",
    })
    assert.equal(a.res.status, 201, a.res.body?.error || "A register failed")
    assert.equal(b.res.status, 201, b.res.body?.error || "B register failed")
    assert.equal(c.res.status, 201, c.res.body?.error || "C register failed")
    tokenA = a.res.body.accessToken
    tokenB = b.res.body.accessToken
    tokenC = c.res.body.accessToken
    idA = a.res.body.user._id
    idB = b.res.body.user._id
    idC = c.res.body.user._id

    // C follows A (followers audience)
    const follow = await request(getApp()).post(`/users/${idA}/follow`).set(authHeader(tokenC))
    assert.equal(follow.status, 200, JSON.stringify(follow.body))

    // A and B become friends without B following A
    const sent = await request(getApp())
      .post(`/users/${idB}/friend-requests`)
      .set(authHeader(tokenA))
    assert.equal(sent.status, 201, JSON.stringify(sent.body))
    const incoming = await request(getApp())
      .get("/users/me/friend-requests?box=incoming")
      .set(authHeader(tokenB))
    const requestId = incoming.body.requests[0]._id
    const accepted = await request(getApp())
      .post(`/users/me/friend-requests/${requestId}/accept`)
      .set(authHeader(tokenB))
    assert.equal(accepted.status, 200, JSON.stringify(accepted.body))
  })

  after(async () => {
    await stopTestApp()
  })

  it("GET /users/me/privacy returns defaults; unauthenticated is 401", async () => {
    const unauth = await request(getApp()).get("/users/me/privacy")
    assert.equal(unauth.status, 401)

    const res = await request(getApp()).get("/users/me/privacy").set(authHeader(tokenA))
    assert.equal(res.status, 200)
    assert.equal(res.body.privacy.friendsCount, "everyone")
    assert.equal(res.body.privacy.whoCanMessage, "everyone")
    assert.equal(res.body.privacy.lastSeen, "everyone")
  })

  it("rejects invalid privacy patch", async () => {
    const badKey = await request(getApp())
      .patch("/users/me/privacy")
      .set(authHeader(tokenA))
      .send({ notAField: "everyone" })
    assert.equal(badKey.status, 400)

    const badValue = await request(getApp())
      .patch("/users/me/privacy")
      .set(authHeader(tokenA))
      .send({ friendsCount: "friends_only" })
    assert.equal(badValue.status, 400)

    const empty = await request(getApp()).patch("/users/me/privacy").set(authHeader(tokenA)).send({})
    assert.equal(empty.status, 400)
  })

  it("only_me hides counts and lists from non-owners; owner still sees", async () => {
    const patch = await request(getApp())
      .patch("/users/me/privacy")
      .set(authHeader(tokenA))
      .send({
        friendsCount: "only_me",
        friendsList: "only_me",
        followersCount: "only_me",
        followersList: "only_me",
        followingCount: "only_me",
        followingList: "only_me",
      })
    assert.equal(patch.status, 200, JSON.stringify(patch.body))

    const asOwner = await request(getApp()).get(`/users/${idA}`).set(authHeader(tokenA))
    assert.equal(asOwner.status, 200)
    assert.equal(asOwner.body.friendsCountHidden, false)
    assert.equal(typeof asOwner.body.friendCount, "number")
    assert.ok(Array.isArray(asOwner.body.friends) || asOwner.body.privacy)

    const asOther = await request(getApp()).get(`/users/${idA}`).set(authHeader(tokenB))
    assert.equal(asOther.status, 200)
    assert.equal(asOther.body.friendsCountHidden, true)
    assert.equal(asOther.body.friendCount, null)
    assert.equal(asOther.body.followersCountHidden, true)
    assert.equal(asOther.body.followingCountHidden, true)
    assert.equal(asOther.body.friends, undefined)

    for (const path of ["friends", "followers", "following"]) {
      const list = await request(getApp())
        .get(`/users/${idA}/${path}`)
        .set(authHeader(tokenB))
      assert.equal(list.status, 403, path)
      assert.equal(list.body.code, "PRIVACY_RESTRICTED")
    }

    const ownerList = await request(getApp()).get(`/users/${idA}/friends`).set(authHeader(tokenA))
    assert.equal(ownerList.status, 200)
  })

  it("followers audience allows followers but not friends-only viewers", async () => {
    const patch = await request(getApp())
      .patch("/users/me/privacy")
      .set(authHeader(tokenA))
      .send({
        friendsCount: "followers",
        friendsList: "followers",
        followersCount: "followers",
        followersList: "followers",
        followingCount: "followers",
        followingList: "followers",
      })
    assert.equal(patch.status, 200)

    const asFollower = await request(getApp()).get(`/users/${idA}`).set(authHeader(tokenC))
    assert.equal(asFollower.status, 200)
    assert.equal(asFollower.body.friendsCountHidden, false)
    assert.equal(typeof asFollower.body.friendCount, "number")

    const followerList = await request(getApp())
      .get(`/users/${idA}/friends`)
      .set(authHeader(tokenC))
    assert.equal(followerList.status, 200)

    const asFriendOnly = await request(getApp()).get(`/users/${idA}`).set(authHeader(tokenB))
    assert.equal(asFriendOnly.status, 200)
    assert.equal(asFriendOnly.body.friendsCountHidden, true)
    assert.equal(asFriendOnly.body.friendCount, null)

    const friendList = await request(getApp())
      .get(`/users/${idA}/friends`)
      .set(authHeader(tokenB))
    assert.equal(friendList.status, 403)
  })

  it("whoCanMessage gates new conversations only", async () => {
    const patch = await request(getApp())
      .patch("/users/me/privacy")
      .set(authHeader(tokenA))
      .send({ whoCanMessage: "followers" })
    assert.equal(patch.status, 200)

    const blocked = await request(getApp())
      .post("/conversations")
      .set(authHeader(tokenB))
      .send({ recipientId: idA, text: "hi" })
    assert.equal(blocked.status, 403)
    assert.equal(blocked.body.code, "PRIVACY_RESTRICTED")

    const allowed = await request(getApp())
      .post("/conversations")
      .set(authHeader(tokenC))
      .send({ recipientId: idA, text: "hello from follower" })
    assert.ok([200, 201].includes(allowed.status), JSON.stringify(allowed.body))

    // Existing thread: B still cannot create; already covered. Tighten to only_me and ensure
    // C's existing conversation remains fetchable.
    await request(getApp())
      .patch("/users/me/privacy")
      .set(authHeader(tokenA))
      .send({ whoCanMessage: "only_me" })

    const convoId = allowed.body.conversation?._id
    assert.ok(convoId)
    const stillOpen = await request(getApp())
      .get(`/conversations/${convoId}`)
      .set(authHeader(tokenC))
    assert.equal(stillOpen.status, 200)

    const newBlocked = await request(getApp())
      .post("/conversations")
      .set(authHeader(tokenC))
      .send({ recipientId: idA, text: "another" })
    // findOrCreate finds existing → allowed
    assert.ok([200, 201].includes(newBlocked.status), JSON.stringify(newBlocked.body))
  })

  it("whoCanComment and whoCanMention enforce on writes", async () => {
    await request(getApp())
      .patch("/users/me/privacy")
      .set(authHeader(tokenA))
      .send({ whoCanComment: "followers", whoCanMention: "followers" })

    const postRes = await request(getApp())
      .post("/posts")
      .set(authHeader(tokenA))
      .field("description", "Privacy post from Ada")
    assert.equal(postRes.status, 201, JSON.stringify(postRes.body))
    const postId = postRes.body.post?._id
    assert.ok(postId, JSON.stringify(postRes.body))

    const deniedComment = await request(getApp())
      .post(`/posts/${postId}/comments`)
      .set(authHeader(tokenB))
      .send({ text: "nope" })
    assert.equal(deniedComment.status, 403)

    const okComment = await request(getApp())
      .post(`/posts/${postId}/comments`)
      .set(authHeader(tokenC))
      .send({ text: "yes from follower" })
    assert.equal(okComment.status, 201, JSON.stringify(okComment.body))

    const deniedMention = await request(getApp())
      .post("/posts")
      .set(authHeader(tokenB))
      .field("description", "Hey @Ada Owner")
      .field("mentionedUserIds", JSON.stringify([idA]))
    assert.equal(deniedMention.status, 403)

    const okMention = await request(getApp())
      .post("/posts")
      .set(authHeader(tokenC))
      .field("description", "Hey @Ada Owner from Cara")
      .field("mentionedUserIds", JSON.stringify([idA]))
    assert.equal(okMention.status, 201, JSON.stringify(okMention.body))
  })

  it("relationship endpoint returns permission flags", async () => {
    await request(getApp())
      .patch("/users/me/privacy")
      .set(authHeader(tokenA))
      .send({ whoCanMessage: "followers", friendsList: "only_me" })

    const res = await request(getApp())
      .get(`/users/${idA}/relationship`)
      .set(authHeader(tokenB))
    assert.equal(res.status, 200)
    assert.equal(res.body.permissions.canMessage, false)
    assert.equal(res.body.permissions.canSeeFriendsList, false)

    const asFollower = await request(getApp())
      .get(`/users/${idA}/relationship`)
      .set(authHeader(tokenC))
    assert.equal(asFollower.body.permissions.canMessage, true)
    assert.equal(asFollower.body.permissions.canSeeFriendsList, false)
  })
})
