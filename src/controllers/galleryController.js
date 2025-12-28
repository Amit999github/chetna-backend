// controllers/galleryController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import Gallery from "../models/galleryModel.js";
import ApiError from "../utils/ApiError.js";
import {
  deleteFromCloudinary,
  getPublicIdFromUrl,
} from "../utils/cloudinary.js";

export const addGallery = asyncHandler(async (req, res) => {
  const { title, expiryAt } = req.body;

  if (!req.file) {
    throw new ApiError(400, "Gallery image is required");
  }
  if (!expiryAt) {
    throw new ApiError(400, "Expiry date is required");
  }

  // Convert string to Date
  const expiryDate = new Date(expiryAt);

  if (isNaN(expiryDate)) {
    throw new ApiError(400, "Invalid date format");
  }
  const isVideo = req.file.mimetype.startsWith("video");
  const gallery = await Gallery.create({
    title,
    galleryImage: req.file.path,
    galleryPublicId: req.file.filename,
    assetType: isVideo ? "video" : "image",
    expiryAt: expiryDate, // now real Date object
  });

  res.status(201).json({
    success: true,
    message: isVideo
      ? "Gallery video uploaded successfully"
      : "Gallery image uploaded successfully",
    data: gallery,
  });
});

// controllers/galleryController.js
export const allGallery = asyncHandler(async (req, res) => {
  const userId = req.user?._id; // if using auth
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 5;
  const search = req.query.search?.trim() || "";
  const expiryAt = req.query.expiryAt; // YYYY-MM-DD

  // Build Query Object
  let query = {};

  // 🔍 Search by title (case-insensitive)
  if (search) {
    query.title = { $regex: search, $options: "i" };
  }

  // 📅 Search by expiry date
  if (expiryAt) {
    // convert string to date
    const start = new Date(expiryAt);
    const end = new Date(expiryAt);
    end.setDate(end.getDate() + 1); // include whole day

    query.expiryAt = { $gte: start, $lt: end };
  }

  // Pagination + sort by newest
  const total = await Gallery.countDocuments(query);
  const data = await Gallery.find(query)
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

export const removeGallery = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // 1️⃣ Check if gallery exists
  const existing = await Gallery.findById(id);
  if (!existing) {
    throw new ApiError(404, "Gallery not found");
  }

  // 2️⃣ Try deleting from Cloudinary
  try {
    if (existing.galleryPublicId) {
      await deleteFromCloudinary(existing.galleryPublicId);
    } else if (existing.galleryImage) {
      const oldId = getPublicIdFromUrl(existing.galleryImage);
      if (oldId) await deleteFromCloudinary(oldId);
    }
  } catch (err) {
    console.warn("Failed deleting old user image:", err.message);
  }

  // 3️⃣ Delete from database
  await Gallery.findByIdAndDelete(id);

  res.status(200).json({
    success: true,
    message: "Gallery deleted successfully",
  });
});
