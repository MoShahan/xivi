import express from "express"

import { createReport } from "../controllers/reports.js"
import { verifyAccessToken } from "../middleware/auth.js"
import { authWriteLimiter } from "../middleware/rateLimit.js"

const router = express.Router()

router.post("/", verifyAccessToken, authWriteLimiter, createReport)

export default router
