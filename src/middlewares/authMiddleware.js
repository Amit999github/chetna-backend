import jwt from "jsonwebtoken";
import User from "../models/userModel.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "./asyncHandler.js";

const protect = asyncHandler(async (req, res, next) => {
  const token =  req.header("Authorization")?.replace("Bearer ", "") || null;
  if (!token) {
    throw new ApiError(401, "Not authorized, no token");
  }

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    req.user = await User.findById(decoded.id).select("-password");
    if (!req.user) throw new ApiError(401, "User not found for this token");
    next();
  } catch (e) {
    throw new ApiError(401, "Not authorized, token failed");
  }
});

export default protect;
