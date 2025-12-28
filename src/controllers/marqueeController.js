import asyncHandler from "../middlewares/asyncHandler.js";
import Marquee from "../models/marqueeModel.js";
import ApiError from "../utils/ApiError.js";

/**
 * POST /api/marquee
 * Create or Update marquee text (UPSERT)
 */
export const upsertMarquee = asyncHandler(async (req, res) => {
  const { text, expiryAt, isActive = true } = req.body;

  if (!text) {
    throw new ApiError(400, "Marquee text is required");
  }

  if (!expiryAt) {
    throw new ApiError(400, "Expiry date is required");
  }

  const expiryDate = new Date(expiryAt);
  if (isNaN(expiryDate)) {
    throw new ApiError(400, "Invalid expiry date");
  }

  if (expiryDate < new Date()) {
    throw new ApiError(400, "Expiry date cannot be in the past");
  }

  // 🔁 UPSERT: only ONE marquee document in DB
  const marquee = await Marquee.findOneAndUpdate(
    {}, // no condition → single document system
    {
      text,
      expiryAt: expiryDate,
      isActive,
    },
    {
      new: true,
      upsert: true, // ⭐ creates if not exists
      setDefaultsOnInsert: true,
    }
  );

  res.status(200).json({
    success: true,
    message: "Marquee updated successfully",
    data: marquee,
  });
});
/**
 * GET /api/marquee
 * For frontend marquee display
 */
export const getActiveMarquee = asyncHandler(async (req, res) => {
  const now = new Date();

  const marquee = await Marquee.findOne({
    isActive: true,
    expiryAt: { $gt: now },
  }).lean();

  res.json({
    success: true,
    data: marquee || null,
  });
});
