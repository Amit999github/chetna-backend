import express from "express";
import protect from "../middlewares/authMiddleware.js";
import checkSubscription from "../middlewares/checkSubscription.js";
import {
  sendInterest,
  revokeInterest,
  getInterestByMe,
  getInterestByOthers,
} from "../controllers/interestControlller.js";

const router = express.Router();

/* ================================
   ⭐ INTEREST ROUTES
================================ */

router.patch("/interest", protect, sendInterest);

/* ================================
   ❌ REVOKE INTEREST ROUTES
================================ */

router.patch("/revoke-interest", protect, revokeInterest);
// GET /api/interests/interest-by-me?page=1&limit=10&search=amit
router.get("/interest-by-me", protect, getInterestByMe);
// GET /api/interests/interest-by-others?page=1&limit=10&search=amit
router.get(
  "/interest-by-others",
  protect,
  getInterestByOthers
);

export default router;
