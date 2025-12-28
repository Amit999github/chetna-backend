import asyncHandler from "../middlewares/asyncHandler.js";
import Subscription from "../models/subscriptionSchema.js";
import ApiError from "../utils/ApiError.js";

export const addOrUpdateSubscription = asyncHandler(async (req, res) => {
  const { planName, mahilaPlan, purushPlan, expiresAt } = req.body;

  if (!planName || !mahilaPlan || !purushPlan || !expiresAt) {
    throw new ApiError(400, "All fields are required");
  }

  const expiryDate = new Date(expiresAt);
  if (isNaN(expiryDate)) throw new ApiError(400, "Invalid expiry date");

  // Step 1: Update existing OR create new (upsert)
  const subscription = await Subscription.findOneAndUpdate(
    {}, // always find first document
    {
      planName,
      mahilaPlan,
      purushPlan,
      expiresAt: expiryDate,
    },
    {
      new: true,
      upsert: true, // create if not exist
      setDefaultsOnInsert: true,
    }
  );

  // Step 2: Delete extra entries (if any duplicate)
  await Subscription.deleteMany({ _id: { $ne: subscription._id } });

  res.status(200).json({
    success: true,
    message: "Subscription plan updated successfully",
    data: subscription,
  });
});


export const getSubscription = asyncHandler(async (req, res) => {
  // Always fetch the only existing plan
  const subscription = await Subscription.findOne({});

  if (!subscription) {
    return res.status(404).json({
      success: false,
      message: "No subscription plan found",
    });
  }

  res.status(200).json({
    success: true,
    data: subscription,
  });
});