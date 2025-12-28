// routes/stateStatsRoutes.js
import express from "express";
import { getStateUserCounts,getSubscriptionGenderLast7Days,getPaymentsWithUserDetails  } from "../controllers/adminController.js";
import  protect  from "../middlewares/authMiddleware.js";
import adminOnly from "../middlewares/adminOnly.js";

const router = express.Router();


router.get("/state-counts", protect, adminOnly, getStateUserCounts);
router.get("/subscriptions/last-7-days", protect, adminOnly, getSubscriptionGenderLast7Days);
router.get("/payments", protect, adminOnly, getPaymentsWithUserDetails);

export default router;
