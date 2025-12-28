// controllers/advertiseController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import Advertise from "../models/advertisementModel.js";
import ApiError from "../utils/ApiError.js";
import {
  deleteFromCloudinary,
  getPublicIdFromUrl,
} from "../utils/cloudinary.js";

export const createAdvertise = asyncHandler(async (req, res) => {
  const { typeOfAdvertise } = req.body;

  if (!typeOfAdvertise) {
    throw new ApiError(400, "typeOfAdvertise is required");
  }

  if (!["main", "package"].includes(typeOfAdvertise)) {
    throw new ApiError(400, "typeOfAdvertise must be 'main' or 'package'");
  }

  // Check if an advertise already exists for this type
  const existing = await Advertise.findOne({ typeOfAdvertise });

  // Extract uploaded cloudinary info
  const uploadedPublicId =
    req.file?.filename || req.file?.public_id || null;
  const uploadedUrl = req.file?.path || req.file?.secure_url || null;

  // Delete old cloudinary image if exists
  if (existing) {
    if (existing.advertisePublicId) {
      try {
        await deleteFromCloudinary(existing.advertisePublicId);
      } catch (err) {
        console.warn("Failed to delete old image:", err.message);
      }
    } else if (existing.advertiseImage) {
      const oldPublicId = getPublicIdFromUrl(existing.advertiseImage);
      if (oldPublicId) {
        try {
          await deleteFromCloudinary(oldPublicId);
        } catch (err) {
          console.warn("Cloudinary deletion (parsed):", err.message);
        }
      }
    }
  }

  const data = {
    typeOfAdvertise,
    advertiseImage: uploadedUrl || existing?.advertiseImage || null,
    advertisePublicId:
      uploadedPublicId ||
      getPublicIdFromUrl(uploadedUrl) ||
      existing?.advertisePublicId ||
      null,
  };

  // upsert ensures only one document per type
  const advertise = await Advertise.findOneAndUpdate(
    { typeOfAdvertise },
    { $set: data },
    { new: true, upsert: true }
  );

  res.status(200).json({
    success: true,
    data: advertise,
    message: "Advertise saved successfully",
  });
});

// Get all adverts
export const getAllAdvertise = asyncHandler(async (req, res) => {
  const ads = await Advertise.find().sort({ typeOfAdvertise: 1 });

  res.status(200).json({
    success: true,
    data: ads,
  });
});

// Get single advertise by type
export const getAdvertiseByType = asyncHandler(async (req, res) => {
  const { type } = req.params;

  if (!["main", "package"].includes(type)) {
    throw new ApiError(400, "Invalid type");
  }

  const ad = await Advertise.findOne({ typeOfAdvertise: type });

  res.status(200).json({
    success: true,
    data: ad,
  });
});
