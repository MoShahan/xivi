import express from "express"

import { listAdminMedia } from "../controllers/adminMedia.js"
import { listAdminPosts } from "../controllers/adminPosts.js"
import {
  getAdminReport,
  listAdminReports,
  resolveAdminReport,
} from "../controllers/adminReports.js"
import { getAdminSummary } from "../controllers/adminSummary.js"
import {
  listTakenDownComments,
  listTakenDownPosts,
  restoreAdminComment,
  restoreAdminPost,
} from "../controllers/adminTakenDown.js"
import { listAdminUsers } from "../controllers/adminUsers.js"
import { requireObjectId } from "../lib/objectId.js"
import { requireAdmin, verifyAccessToken } from "../middleware/auth.js"
import { authReadLimiter, authWriteLimiter } from "../middleware/rateLimit.js"

const router = express.Router()

router.use(verifyAccessToken, requireAdmin)

router.get("/summary", authReadLimiter, getAdminSummary)
router.get("/users", authReadLimiter, listAdminUsers)
router.get("/posts", authReadLimiter, listAdminPosts)
router.get("/media", authReadLimiter, listAdminMedia)

router.get("/reports", authReadLimiter, listAdminReports)
router.get("/reports/:id", authReadLimiter, requireObjectId("id"), getAdminReport)
router.patch("/reports/:id", authWriteLimiter, requireObjectId("id"), resolveAdminReport)

router.get("/taken-down/posts", authReadLimiter, listTakenDownPosts)
router.get("/taken-down/comments", authReadLimiter, listTakenDownComments)
router.post("/posts/:postId/restore", authWriteLimiter, requireObjectId("postId"), restoreAdminPost)
router.post(
  "/posts/:postId/comments/:commentId/restore",
  authWriteLimiter,
  requireObjectId("postId"),
  requireObjectId("commentId"),
  restoreAdminComment
)

export default router
