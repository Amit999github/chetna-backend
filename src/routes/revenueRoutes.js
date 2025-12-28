// routes/revenueRoutes.js
import express from "express";
import { getRevenueStats } from "../controllers/revenueController.js";
import protect from "../middlewares/authMiddleware.js";
import adminOnly from "../middlewares/adminOnly.js";

const router = express.Router();

/**
 * GET /api/admin/revenue
 * Protected, admin-only
 */
router.get("/", getRevenueStats);

export default router;
