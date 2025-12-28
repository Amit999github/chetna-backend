import ApiError from "../utils/ApiError.js";

export const adminOnly = (req, res, next) => {
  if (!req.user) {
    throw new ApiError(401, "Unauthorized user");
  }

  if (req.user.role !== "admin") {
    throw new ApiError(403, "Only admin can perform this action");
  }

  next();
};
