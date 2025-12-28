// routes/revenueRoutes.js
import express from "express";
import { addOrUpdateSubscription,getSubscription } from "../controllers/subscriptionController.js";
import protect from "../middlewares/authMiddleware.js";
import adminOnly from "../middlewares/adminOnly.js";

const router = express.Router();

router.post("/subscription", addOrUpdateSubscription);
router.get("/subscription", getSubscription);


export default router;
