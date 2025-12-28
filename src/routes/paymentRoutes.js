import express from "express";
import {
  byUserPayments,
  createOrder,
  verifyPayment,
} from "../controllers/paymentController.js";
const router = express.Router();
import protect from "../middlewares/authMiddleware.js";

router.post("/create-order", protect, createOrder);
router.post("/verify-payment", protect, verifyPayment);
router.get("/:userId", protect, byUserPayments);
export default router;
