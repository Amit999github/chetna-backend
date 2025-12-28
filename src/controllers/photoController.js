import Photo from "../models/photoModel.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../middlewares/asyncHandler.js";

/**
 * @desc    Create photo
 * @route   POST /api/photos
 */
export const createPhoto = asyncHandler(async (req, res) => {
  const { name } = req.body;

  if (!name) {
    throw new ApiError(400, "Name is required");
  }

  if (!req.file) {
    throw new ApiError(400, "Photo is required");
  }

  const photo = await Photo.create({
    name,
    photo: req.file.path, // Cloudinary URL
  });

  res.status(201).json({
    success: true,
    message: "Photo uploaded successfully",
    data: photo,
  });
});

/**
 * @desc    Get all photos
 * @route   GET /api/photos
 */
export const getAllPhotos = asyncHandler(async (req, res) => {
  const photos = await Photo.find().sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: photos.length,
    data: photos,
  });
});

/**
 * @desc    Get single photo
 * @route   GET /api/photos/:id
 */
export const getPhotoById = asyncHandler(async (req, res) => {
  const photo = await Photo.findById(req.params.id);

  if (!photo) {
    throw new ApiError(404, "Photo not found");
  }

  res.status(200).json({
    success: true,
    data: photo,
  });
});

/**
 * @desc    Update photo
 * @route   PUT /api/photos/:id
 */
export const updatePhoto = asyncHandler(async (req, res) => {
  const photo = await Photo.findById(req.params.id);

  if (!photo) {
    throw new ApiError(404, "Photo not found");
  }

  if (req.body.name) photo.name = req.body.name;
  if (req.file) photo.photo = req.file.path;

  await photo.save();

  res.status(200).json({
    success: true,
    message: "Photo updated successfully",
    data: photo,
  });
});

/**
 * @desc    Delete photo
 * @route   DELETE /api/photos/:id
 */
export const deletePhoto = asyncHandler(async (req, res) => {
  const photo = await Photo.findById(req.params.id);

  if (!photo) {
    throw new ApiError(404, "Photo not found");
  }

  await photo.deleteOne();

  res.status(200).json({
    success: true,
    message: "Photo deleted successfully",
  });
});
