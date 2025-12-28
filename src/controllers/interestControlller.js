import asyncHandler from "../middlewares/asyncHandler.js";
import mongoose from "mongoose";
import User from "../models/userModel.js";
import ApiError from "../utils/ApiError.js";

const toObjectIdSafe = (id) => {
  if (!id) return null;
  // if already an ObjectId instance
  if (id instanceof mongoose.Types.ObjectId) return id;
  // if valid string id
  const str = String(id).trim();
  if (mongoose.isValidObjectId(str)) return new mongoose.Types.ObjectId(str);
  return null;
};

export const sendInterest = asyncHandler(async (req, res) => {
  const senderId = toObjectIdSafe(req.user._id); // logged-in user
  const receiverId = toObjectIdSafe(req.body.receiverId);

  if (!receiverId) throw new ApiError(400, "Receiver ID is required");

  // Sender: Add receiver in "interestByMe"
  const user = await User.findByIdAndUpdate(senderId, {
    $addToSet: { interestsByMe: receiverId },
  }).select("name interestsByMe interestsByOthers");

  // Receiver: Add sender in "interestByOthers"
  await User.findByIdAndUpdate(receiverId, {
    $addToSet: { interestsByOthers: senderId },
  }).select("name interestsByMe interestsByOthers");

  res.status(200).json({ message: "Interest sent successfully", user });
});

export const revokeInterest = asyncHandler(async (req, res) => {
  const senderId = toObjectIdSafe(req.user._id); // logged-in user
  const receiverId = toObjectIdSafe(req.body.receiverId);

  if (!receiverId) throw new ApiError(400, "Receiver ID is required");

  // Sender: Remove receiver from "interestsByMe"
  const sendUser = await User.findByIdAndUpdate(
    senderId,
    { $pull: { interestsByMe: receiverId } },
    { new: true }
  ).select("name interestsByMe interestsByOthers");

  // Receiver: Remove sender from "interestsByOthers"
  const receiveUser = await User.findByIdAndUpdate(
    receiverId,
    { $pull: { interestsByOthers: senderId } },
    { new: true }
  ).select("name interestsByMe interestsByOthers");

  res.status(200).json({
    message: "Interest revoked successfully",
    sendUser,
    receiveUser,
  });
});

/* ======================================================
   ⭐ GET — INTEREST BY ME LIST (with pagination + search)
====================================================== */
export const getInterestByMe = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const search = req.query.search?.trim() || "";

  // Get the user and find interestByMe list
  const user = await User.findById(userId).select("interestsByMe");
  if (!user) return res.status(404).json({ message: "User not found" });

  const interestIds = user.interestsByMe || [];

  // Build search filter
  const searchFilter = search
    ? { _id: { $in: interestIds }, name: { $regex: search, $options: "i" } }
    : { _id: { $in: interestIds } };

  // Pagination
  const skip = (page - 1) * limit;

  const interestsByMe = await User.find(searchFilter)
    .select("name age city profileImage") // select fields you want
    .skip(skip)
    .limit(limit)
    .sort({ createdAt: -1 });

  const total = await User.countDocuments(searchFilter);

  res.status(200).json({
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    interestsByMe,
  });
});

/* ======================================================
   ⭐ GET — INTEREST BY OTHERS LIST (with pagination + search)
====================================================== */
export const getInterestByOthers = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const search = req.query.search?.trim() || "";

  // Get the user and find interestByOthers list
  const user = await User.findById(userId).select("interestsByOthers");
  if (!user) return res.status(404).json({ message: "User not found" });

  const interestIds = user.interestsByOthers || [];

  // Build search filter
  const searchFilter = search
    ? { _id: { $in: interestIds }, name: { $regex: search, $options: "i" } }
    : { _id: { $in: interestIds } };

  // Pagination
  const skip = (page - 1) * limit;

  const interestsByOthers = await User.find(searchFilter)
    .select("name age city profileImage")
    .skip(skip)
    .limit(limit)
    .sort({ createdAt: -1 });

  const total = await User.countDocuments(searchFilter);

  res.status(200).json({
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    interestsByOthers,
  });
});
