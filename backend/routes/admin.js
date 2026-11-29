import express from "express"

import { listAdminPosts } from "../controllers/adminPosts.js"
import { getAdminSummary } from "../controllers/adminSummary.js"
import { listAdminUsers } from "../controllers/adminUsers.js"
import { requireAdmin, verifyAccessToken } from "../middleware/auth.js"
import { authReadLimiter } from "../middleware/rateLimit.js"

const router = express.Router()

router.use(verifyAccessToken, requireAdmin, authReadLimiter)

router.get("/summary", getAdminSummary)
router.get("/users", listAdminUsers)
router.get("/posts", listAdminPosts)

export default router
