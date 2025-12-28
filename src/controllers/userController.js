// src/controllers/authController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import User from "../models/userModel.js";
import Otp from "../models/otpModel.js";
import ApiError from "../utils/ApiError.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { sendPasswordResetLink, sendOtpEmail } from "../utils/emailTemplate.js";

// ------------------------
// TOKEN HELPERS
// ------------------------
const generateAccessToken = (id) =>
  jwt.sign({ id }, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: "1d",
  });

const generateResetPasswordToken = (id) =>
  jwt.sign({ id }, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: "15m",
  });

const generateRefreshToken = (id) =>
  jwt.sign({ id }, process.env.REFRESH_TOKEN_SECRET, {
    expiresIn: "30d",
  });

// ------------------------
// COOKIE OPTIONS (WORKS IN LOCALHOST)
// ------------------------
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/api/users/refresh-token",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

// ------------------------
// REGISTER
// ------------------------
export const registerUser = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password,
    mobileNumber,
    profileFor,
    gender,
    age,
    birthDate,
    maritalStatus,
    country,
    state,
    district,
    city,
    highestEducation,
    educationDetails,
    workType,
    profession,
    professionDetails,
    monthlyIncome,
  } = req.body;

  if (!name || !mobileNumber || !password)
    throw new ApiError(400, "Name, mobile and password required");

  const Mobileexist = await User.findOne({ mobileNumber });
  const Emailexist = await User.findOne({ email });
  if (Mobileexist) throw new ApiError(400, "Mobile already registered");
  if (Emailexist) throw new ApiError(400, "Email already registered");

  const user = await User.create({
    name,
    email,
    password,
    mobileNumber,
    profileFor,
    gender,
    age,
    birthDate,
    maritalStatus,
    country,
    state,
    district,
    city,
    highestEducation,
    educationDetails,
    workType,
    profession,
    professionDetails,
    monthlyIncome,

    profileImage: req?.file?.path || null,
    // favorite and interest default to [] via schema
  });

  // fetch user without password to send in response
  const userSafe = await User.findById(user._id).select("-password");

  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  res.cookie("refreshToken", refreshToken, cookieOptions);

  res.status(201).json({
    success: true,
    message: "Registration successful",
    accessToken,
    user: userSafe, // direct DB object (no password)
  });
});

// ------------------------
// LOGIN
// ------------------------
export const loginUser = asyncHandler(async (req, res) => {
  const { mobileNumber, password } = req.body;

  if (!mobileNumber || !password)
    throw new ApiError(400, "Mobile number and password are required");

  const user = await User.findOne({ mobileNumber }).select("+password");
  if (!user) throw new ApiError(401, "User not found");

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch)
    throw new ApiError(401, "Enter valid mobile number or password");

  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  res.cookie("refreshToken", refreshToken, cookieOptions);

  // fetch user without password
  const userSafe = await User.findById(user._id).select("-password");

  res.json({
    success: true,
    message: "Login successful",
    accessToken,
    user: userSafe,
  });
});

// ------------------------
// REFRESH TOKEN
// ------------------------
export const refreshAccessToken = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken)
    throw new ApiError(401, "No refresh token, please login again");

  jwt.verify(
    refreshToken,
    process.env.REFRESH_TOKEN_SECRET,
    async (err, decoded) => {
      if (err)
        return res.status(403).json({
          message: "Invalid or expired refresh token",
        });

      const user = await User.findById(decoded.id).select("-password");
      if (!user) return res.status(404).json({ message: "User not found" });

      const newAccessToken = generateAccessToken(user._id);

      res.json({
        success: true,
        accessToken: newAccessToken,
        user, // direct DB object (no password)
      });
    }
  );
});

// ------------------------
// LOGOUT
// ------------------------
export const logoutUser = asyncHandler(async (req, res) => {
  res.clearCookie("refreshToken", { path: "/api/users/refresh-token" });
  res.json({ success: true, message: "Logged out successfully" });
});

// ------------------------
// GET MY PROFILE
// ------------------------
export const getMe = asyncHandler(async (req, res) => {
  // req.user should be set by auth middleware; ensure we fetch fresh copy without password
  const userId = req?.user?._id || req?.user?.id;
  if (!userId) throw new ApiError(401, "Unauthorized");

  const user = await User.findById(userId).select("-password");
  if (!user) throw new ApiError(404, "User not found");

  res.json({ success: true, user });
});

// ------------------------
// PASSWORD RESET FLOW
// ------------------------
export const sendPasswordLink = asyncHandler(async (req, res) => {
  const { email, mobileNumber } = req.body;
  if (!email) throw new ApiError(400, "Email is required");
  if (!mobileNumber) throw new ApiError(400, "Mobile Number is required");

  const user = await User.findOne({ email, mobileNumber });
  if (!user)
    throw new ApiError(
      404,
      "User not found with provided email and mobile number"
    );

  const token = generateResetPasswordToken(user._id);

  if (token) {
    process.nextTick(() => {
      sendPasswordResetLink(
        email,
        `${process.env.FRONTEND_URL}/reset-password/${user._id}/${token}`
      );
    });
  }
  res.json({
    success: true,
    message: "Password reset link sent to your email ! Check your Mail",
  });
});

export const varifyPasswordResetToken = asyncHandler(async (req, res) => {
  const { id, token } = req.params;

  const user = await User.findOne({ _id: id });
  if (!user) throw new ApiError(404, "User not found");

  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {
    if (err) throw new ApiError(401, "Invalid or expired token");
  });

  res.json({ success: true, message: "Token is valid" });
});

export const updatePassword = asyncHandler(async (req, res) => {
  const { id, token } = req.params;
  const { password } = req.body;
  const user = await User.findOne({ _id: id });
  if (!user) throw new ApiError(404, "User not found");

  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {
    if (err) throw new ApiError(401, "Invalid or expired token");
  });

  if (!password) throw new ApiError(400, "Password is required");

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);
  await User.findByIdAndUpdate(id, { password: hashedPassword }, { new: true });

  res.json({ success: true, message: "Password updated successfully" });
});

export const addFavorite = asyncHandler(async (req, res) => {
  const currentUserId = req.user?._id || req.user?.id;
  const { targetId } = req.params;

  if (!currentUserId) throw new ApiError(401, "Unauthorized");
  if (!targetId) throw new ApiError(400, "Target user id is required");

  // Prevent favoriting yourself
  if (currentUserId.toString() === targetId.toString()) {
    throw new ApiError(400, "You cannot add yourself to favorites");
  }

  // Ensure target exists
  const targetUser = await User.findById(targetId).select("_id");
  if (!targetUser) throw new ApiError(404, "Target user not found");

  // Use $addToSet so duplicates aren't created
  await User.findByIdAndUpdate(
    currentUserId,
    { $addToSet: { favorite: targetId } },
    { new: true }
  );

  // Only return a simple message — do not send user data
  res.json({ success: true, message: "Added to favorites" });
});

// ------------------------
// Remove from Favorites
// PATCH /api/users/favorite/remove/:targetId
// ------------------------
export const removeFavorite = asyncHandler(async (req, res) => {
  const currentUserId = req.user?._id || req.user?.id;
  const { targetId } = req.params;

  if (!currentUserId) throw new ApiError(401, "Unauthorized");
  if (!targetId) throw new ApiError(400, "Target user id is required");

  const targetUser = await User.findById(targetId).select("_id");
  if (!targetUser) throw new ApiError(404, "Target user not found");

  // Use $pull to remove the id from the array
  await User.findByIdAndUpdate(
    currentUserId,
    { $pull: { favorite: targetId } },
    { new: true }
  );

  // Only return a simple message — do not send user data
  res.json({ success: true, message: "Removed from favorites" });
});

// -------------------------------------------------------------------
// SEND OTP FOR LOGIN
// POST /api/users/send-otp
// -------------------------------------------------------------------
export const sendLoginOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) throw new ApiError(400, "Email is required");

  const user = await User.findOne({ email });
  if (!user) throw new ApiError(404, "No user found with this email");

  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Expire in 10 minutes
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  // Remove old OTPs
  await Otp.deleteMany({ email });

  // Save new OTP
  await Otp.create({ email, otp, expiresAt });

  // Send Email
  await sendOtpEmail(email, otp, 10);

  res.json({
    success: true,
    message: "OTP sent successfully to your email",
  });
});

// -------------------------------------------------------------------
// VERIFY OTP LOGIN
// POST /api/users/verify-otp
// -------------------------------------------------------------------
export const verifyLoginOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) throw new ApiError(400, "Email and OTP are required");

  const validOtp = await Otp.findOne({ email, otp });

  if (!validOtp) throw new ApiError(400, "Invalid OTP");

  if (validOtp.expiresAt < new Date()) {
    await Otp.deleteMany({ email });
    throw new ApiError(400, "OTP expired");
  }

  // OTP Verified -> Login user
  const user = await User.findOne({ email }).select("-password");

  if (!user) throw new ApiError(404, "User not found");

  // tokens
  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  // set cookie
  res.cookie("refreshToken", refreshToken, cookieOptions);

  // Delete OTP after success
  await Otp.deleteMany({ email });

  return res.json({
    success: true,
    message: "OTP verified. Login successful",
    accessToken,
    user,
  });
});

export const deactivateAccount = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const currentUserId = req.user?._id || req.user?.id;
  if (!reason) throw new ApiError(400, "Deactivate reason is required");
  const user = await User.findById(currentUserId);
  if (!user) throw new ApiError(400, "User not fount");

  if (user.accountStatus !== "active")
    throw new ApiError(400, "Account already deactivated or deleted");

  user.accountStatus = "deactivated";
  user.deactivationReason = reason;

  await user.save();
  res.clearCookie("refreshToken", { path: "/api/users/refresh-token" });

  res.status(200).json({
    success: true,
    message: "Account successfully deactivated",
  });
});

export const blockUser = asyncHandler(async (req, res) => {
  const { userIdToBlock } = req.body;
  const myId = req.user?._id;

  if (!userIdToBlock) {
    throw new ApiError(400, "User id to block is required");
  }

  if (userIdToBlock.toString() === myId.toString()) {
    throw new ApiError(400, "You cannot block yourself");
  }

  const user = await User.findById(myId);
  const userToBlock = await User.findById(userIdToBlock);

  if (!user || !userToBlock) {
    throw new ApiError(404, "User not found");
  }

  // Already blocked
  if (user.blockedUsers?.includes(userIdToBlock)) {
    throw new ApiError(400, "User already blocked");
  }

  user.blockedUsers.push(userIdToBlock);
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    success: true,
    message: "User blocked successfully",
  });
});

export const unblockUser = asyncHandler(async (req, res) => {
  const { userIdToUnblock } = req.body;
  const myId = req.user?._id;

  if (!userIdToUnblock) {
    throw new ApiError(400, "User id to unblock is required");
  }

  if (userIdToUnblock.toString() === myId.toString()) {
    throw new ApiError(400, "You cannot unblock yourself");
  }

  const user = await User.findById(myId);
  const userToUnblock = await User.findById(userIdToUnblock);

  if (!user || !userToUnblock) {
    throw new ApiError(404, "User not found");
  }

  // Not blocked
  if (!user.blockedUsers?.includes(userIdToUnblock)) {
    throw new ApiError(400, "User is not in blocked list");
  }

  // Remove user from blockedUsers array
  user.blockedUsers = user.blockedUsers.filter(
    (id) => id.toString() !== userIdToUnblock.toString()
  );

  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    success: true,
    message: "User unblocked successfully",
  });
});

export const allBlockedUser = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  const user = await User.findById(userId).populate({
    path: "blockedUsers",
    select: "name profileImage age city state accountStatus",
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  res.status(200).json({
    success: true,
    count: user.blockedUsers.length,
    blockedUsers: user.blockedUsers,
  });
});
