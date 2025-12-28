import asyncHandler from "../middlewares/asyncHandler.js";
import Template from "../models/templateModel.js";
import ApiError from "../utils/ApiError.js";

/**
 * Create or Update SINGLE template
 * - Always only ONE document
 * - New data replaces old one
 */
export const upsertTemplate = asyncHandler(async (req, res) => {
  const { year, aayojanplace, aayojandate } = req.body;

  if (!year || !aayojanplace || !aayojandate) {
    throw new ApiError(400, "All fields are required");
  }

  const parsedDate = new Date(aayojandate);
  if (isNaN(parsedDate)) {
    throw new ApiError(400, "Invalid aayojandate");
  }

  // upsert → update first or create new
  const template = await Template.findOneAndUpdate(
    {}, // always first document
    {
      year,
      aayojanplace,
      aayojandate: parsedDate,
    },
    {
      new: true,
      upsert: true,
    }
  );

  // safety: delete extras
  await Template.deleteMany({ _id: { $ne: template._id } });

  res.status(200).json({
    success: true,
    message: "Template saved successfully",
    data: template,
  });
});

/**
 * Get single template
 */
export const getTemplate = asyncHandler(async (req, res) => {
  const template = await Template.findOne({});

  if (!template) {
    return res.status(404).json({
      success: false,
      message: "No template found",
    });
  }

  res.status(200).json({
    success: true,
    data: template,
  });
});
