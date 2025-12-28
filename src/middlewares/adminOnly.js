// middlewares/adminOnly.js
import ApiError from "../utils/ApiError.js";

export const adminOnly = (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Not authorized"));
  if (req.user.role !== "admin") return next(new ApiError(403, "Admin only"));
  next();
};

export default adminOnly;
