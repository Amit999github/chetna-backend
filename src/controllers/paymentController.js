// controllers/paymentController.js
import mongoose from "mongoose";
import asyncHandler from "../middlewares/asyncHandler.js";
import User from "../models/userModel.js";
import Payment from "../models/paymentModel.js";
import Subscription from "../models/subscriptionSchema.js";
import crypto from "crypto";
import { razorpayInstance } from "../utils/razorpay.js";
import ApiError from "../utils/ApiError.js";
import { sendPaymentSuccessEmail } from "../utils/emailTemplate.js"; // optional, keep if used

/**
 * CREATE ORDER
 * Uses Subscription document's mahilaPlan / purushPlan to set amount.
 * Expects req.user to be populated by auth middleware.
 */
export const createOrder = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) throw new ApiError(401, "Unauthorized user");

  // Read subscription settings
  const subscriptionSettings = await Subscription.findOne({});
  if (!subscriptionSettings) {
    throw new ApiError(
      500,
      "Subscription plans are not configured. Please set them via admin."
    );
  }

  // Normalize gender and choose price
  const rawGender = (user.gender || "").toString().trim().toLowerCase();
  const maleKeywords = ["पुरुष", "पुरूष", "male", "m", "man"];
  const femaleKeywords = ["महिला", "female", "f", "woman"];

  let amountRupees;
  if (maleKeywords.includes(rawGender)) {
    amountRupees = Number(subscriptionSettings.purushPlan);
  } else if (femaleKeywords.includes(rawGender)) {
    amountRupees = Number(subscriptionSettings.mahilaPlan);
  } else {
    // default fallback (choose mahilaPlan to be safe)
    amountRupees = Number(subscriptionSettings.mahilaPlan);
  }

  if (!Number.isFinite(amountRupees) || amountRupees <= 0) {
    throw new ApiError(
      500,
      "Invalid plan amount configured for the selected gender."
    );
  }

  // Convert to paisa (integer)
  const amountInPaisa = Math.round(amountRupees * 100);

  const options = {
    amount: amountInPaisa,
    currency: "INR",
    receipt: `receipt_${Date.now()}`,
    notes: {
      userId: user._id.toString(),
      email: user.email || "",
      mobileNumber: user.mobileNumber || "",
      username: user.name || "",
      planUsed: subscriptionSettings.planName || "",
      planExpiresAt: subscriptionSettings.expiresAt
        ? new Date(subscriptionSettings.expiresAt).toISOString()
        : "",
    },
  };

  const order = await razorpayInstance.orders.create(options);

  // Create Payment Document
  const payment = await Payment.create({
    user: user._id,
    amount: order.amount, // in paisa
    currency: order.currency,
    razorpayOrderId: order.id,
    status: "order_created",
    raw: { order },
    createdAtRzp: order.created_at,
  });

  // Push payment reference to user
  await User.findByIdAndUpdate(user._id, {
    $push: { payments: payment._id },
  });

  return res.json({
    success: true,
    key: process.env.RAZORPAY_KEY_ID,
    order,
    amount: order.amount,
    amountDisplay: amountRupees,
    paymentId: payment._id,
  });
});

/**
 * VERIFY PAYMENT
 * Expects razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentDocId (optional)
 *
 * Now: subscription expiry is taken from Subscription.expiresAt (admin-controlled) if valid and in future.
 *       Otherwise falls back to process.env.SUBSCRIPTION_VALIDITY_DAYS (default 30 days).
 */
export const verifyPayment = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) throw new ApiError(401, "Unauthorized user");

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    paymentDocId,
  } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new ApiError(400, "All fields required");
  }

  // ---------------- SIGNATURE VERIFY ----------------
  const signString = razorpay_order_id + "|" + razorpay_payment_id;
  const expectedSign = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(signString)
    .digest("hex");

  if (expectedSign !== razorpay_signature) {
    throw new ApiError(400, "Payment verification failed");
  }

  // ---------------- FETCH PAYMENT ----------------
  const rzpPayment = await razorpayInstance.payments.fetch(razorpay_payment_id);

  // ---------------- PAYMENT DOC ----------------
  let paymentDoc = paymentDocId
    ? await Payment.findById(paymentDocId)
    : await Payment.findOne({ razorpayOrderId: razorpay_order_id });

  if (!paymentDoc) {
    paymentDoc = await Payment.create({
      user: user._id,
      amount: rzpPayment.amount,
      currency: rzpPayment.currency,
      razorpayOrderId: rzpPayment.order_id,
      razorpayPaymentId: rzpPayment.id,
      status: rzpPayment.status,
      raw: { rzpPayment },
    });

    await User.findByIdAndUpdate(user._id, {
      $push: { payments: paymentDoc._id },
    });
  }

  // update payment
  paymentDoc.razorpayPaymentId = rzpPayment.id;
  paymentDoc.status = rzpPayment.status;
  paymentDoc.method = rzpPayment.method;
  paymentDoc.amount = rzpPayment.amount;
  paymentDoc.currency = rzpPayment.currency;
  paymentDoc.captured = rzpPayment.captured;
  paymentDoc.fee = rzpPayment.fee;
  paymentDoc.tax = rzpPayment.tax;
  paymentDoc.razorpaySignature = razorpay_signature;
  paymentDoc.raw = { ...paymentDoc.raw, rzpPayment };

  await paymentDoc.save();

  // ---------------- SUBSCRIPTION LOGIC (ONLY ADMIN) ----------------
  const subscription = await Subscription.findOne({});

  if (!subscription || !subscription.expiresAt) {
    throw new ApiError(500, "Admin subscription expiry not configured");
  }

  const startDate = new Date();

  // 🔥 IMPORTANT FIX: expiry ko END OF DAY treat karo
  let expiryDate = new Date(subscription.expiresAt);
  expiryDate.setHours(23, 59, 59, 999);

  // Agar admin expiry pehle hi khatam ho chuki hai
  if (expiryDate < startDate) {
    // 🔥 FALLBACK (missing OR expired admin expiry)

    expiryDate = new Date(startDate);
    expiryDate.setDate(expiryDate.getDate() + 365);

    console.warn("Admin expiry missing or expired — default 365 days applied");
  }

  // ---------------- UPDATE USER ----------------
  user.subscriptionStatus = true;
  user.subscriptionAmount = (rzpPayment.amount || 0) / 100;
  user.subscriptionStartDate = startDate;
  user.subscriptionExpiryDate = expiryDate;
  user.lastPayment = paymentDoc._id;

  await user.save();

  // ---------------- OPTIONAL EMAIL ----------------
  try {
    if (process.env.SEND_EMAIL_ON_PAYMENT === "true") {
      await sendPaymentSuccessEmail(user.email, {
        amount: user.subscriptionAmount,
        startDate,
        expiryDate,
      });
    }
  } catch (err) {
    console.warn("Payment email failed", err);
  }

  return res.json({
    success: true,
    message: "Payment verified successfully",
    payment: paymentDoc,
    user,
    subscriptionExpiryTakenFromAdmin: true,
  });
});

export const byUserPayments = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ success: false, msg: "Invalid user ID" });
  }
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 10, 50);
  const skip = (page - 1) * limit;

  // ---------- 3. Filters ----------
  const filter = {
    user: userId,
  };

  if (req.query.status) {
    filter.status = req.query.status;
  }

  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }

  // ---------- 4. Query ----------
  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("-raw -razorpaySignature") // hide sensitive fields
      .lean(),

    Payment.countDocuments(filter),
  ]);

  // ---------- 5. Response ----------
  res.status(200).json({
    success: true,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    data: payments,
  });
});
