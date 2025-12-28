import express from "express";
import {
  upsertMarquee,
  getActiveMarquee,
} from "../controllers/marqueeController.js";
import protect from "../middlewares/authMiddleware.js";
import admin from "../middlewares/adminOnly.js";

const router = express.Router();

// Admin – create/update marquee
router.post("/",protect, admin,upsertMarquee);

// Public – get marquee text
router.get("/", getActiveMarquee);

export default router;
