// src/middlewares/checkSubscription.js
import asyncHandler from "./asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import User from "../models/userModel.js";

/**
 * Use AFTER protect middleware (req.user must exist).
 *
 * Behavior:
 * - If user has no subscription -> 403 (please buy)
 * - If expiry missing or expiry <= now -> mark subscription false and clear dates -> 403 (expired)
 * - Else -> next()
 */
const checkSubscription = asyncHandler(async (req, res, next) => {
  const user = req.user;
  if (!user) throw new ApiError(401, "Not authorized");

  // If user never purchased
  if (!user.subscriptionStatus) {
    return res.status(403).json({
      success: false,
      message: "No active subscription. Please buy a package to access this resource.",
    });
  }

  // Ensure we have a valid expiry date
  const expiry = user.subscriptionExpiryDate;
  if (!expiry) {
    // Mark subscription as expired/invalid in DB
    await User.findByIdAndUpdate(
      user._id,
      {
        subscriptionStatus: false,
        subscriptionStartDate: null,
        subscriptionExpiryDate: null,
      },
      { new: true }
    );

    return res.status(403).json({
      success: false,
      message:
        "Subscription record invalid (no expiry date). Your package is considered expired — please re-subscribe.",
    });
  }

  // Compare times (treat expiry <= now as expired)
  const now = new Date();
  const expiryDate = new Date(expiry);

  if (expiryDate.getTime() <= now.getTime()) {
    // expired -> update DB and respond
    await User.findByIdAndUpdate(
      user._id,
      {
        subscriptionStatus: false,
        subscriptionStartDate: null,
        subscriptionExpiryDate: null,
      },
      { new: true }
    );

    return res.status(403).json({
      success: false,
      message: "Your package has expired. Please renew to continue.",
    });
  }

  // Subscription valid -> continue
  next();
});

export default checkSubscription;