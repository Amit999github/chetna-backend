import asyncHandler from "../middlewares/asyncHandler.js";
import User from "../models/userModel.js";
import ApiError from "../utils/ApiError.js";

/* ==========================================
   ⭐ ADD TO FAVORITE (UNIQUE Using $addToSet)
========================================== */
export const addFavorite = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { profileId } = req.body;

  if (!profileId) throw new ApiError(400, "Profile ID required");

  const user = await User.findByIdAndUpdate(
    userId,
    { $addToSet: { favorite: profileId } }, // unique
    { new: true }
  );

  return res.json({
    success: true,
    message: "Profile added to favorites",
    favorites: user.favorite,
  });
});

/* ==========================================
   ❌ REMOVE FAVORITE (Using $pull)
========================================== */
export const removeFavorite = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { profileId } = req.body;

  if (!profileId) throw new ApiError(400, "Profile ID required");

  const user = await User.findByIdAndUpdate(
    userId,
    { $pull: { favorite: profileId } },
    { new: true }
  );

  return res.json({
    success: true,
    message: "Profile removed from favorites",
    favorites: user.favorite,
  });
});

/* ==========================================
   🔍 GET ALL FAVORITES
========================================== */
export const getFavorites = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const user = await User.findById(userId)
    .populate("favorite", "-password -__v")
    .select("favorite");

  if (!user) throw new ApiError(404, "User not found");

  return res.json({
    success: true,
    favorites: user.favorite,
  });
});
