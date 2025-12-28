// controllers/PromotionController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import Asset from "../models/assetModel.js";
import ApiError from "../utils/ApiError.js";
import {
  deleteFromCloudinary,
  getPublicIdFromUrl,
} from "../utils/cloudinary.js";

export const addAssets = asyncHandler(async (req, res) => {
  const { title } = req.body;

  if (!req.file) {
    throw new ApiError(400, "Asset image is required");
  }
  // Convert string to Date
  const isVideo = req.file.mimetype.startsWith("video");

  const asset = await Asset.create({
    title,
    assetImage: req.file.path,
    assetPublicId: req.file.filename,
    assetType: isVideo ? "video" : "image",
  });

  res.status(201).json({
    success: true,
    message: "Asset image uploaded successfully",
    data: asset,
  });
});

// controllers/PromotionController.js
export const allAssets = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 5;
  const search = req.query.search?.trim() || "";

  // Build Query Object
  let query = {};

  // 🔍 Search by title (case-insensitive)
  if (search) {
    query.title = { $regex: search, $options: "i" };
  }

  // 📅 Search by expiry date
  // Pagination + sort by newest
  const total = await Asset.countDocuments(query);
  const data = await Asset.find(query)
    .sort({ createdAt: -1 }) // newest first
    .skip((page - 1) * limit)
    .limit(limit);

  res.status(200).json({
    success: true,
    totalDocs: total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    count: data.length,
    data,
  });
});

export const removeAssets = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // 1️⃣ Check if Promotion exists
  const existing = await Asset.findById(id);
  if (!existing) {
    throw new ApiError(404, "Assets not found");
  }

  // 2️⃣ Try deleting from Cloudinary
  try {
    if (existing.assetPublicId) {
      await deleteFromCloudinary(existing.assetPublicId);
    } else if (existing.assetImage) {
      const oldId = getPublicIdFromUrl(existing.assetImage);
      if (oldId) await deleteFromCloudinary(oldId);
    }
  } catch (err) {
    console.warn("Failed deleting old user image:", err.message);
  }

  // 3️⃣ Delete from database
  await Asset.findByIdAndDelete(id);

  res.status(200).json({
    success: true,
    message: "Assets deleted successfully",
  });
});
