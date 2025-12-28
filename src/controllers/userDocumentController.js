// src/controllers/userDocumentController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import UserDocument from "../models/userDocumentModel.js";
import ApiError from "../utils/ApiError.js";
import { deleteFromCloudinary } from "../utils/cloudinary.js";

/* ================== Upload Document ================== */
export const uploadDocument = asyncHandler(async (req, res) => {
  const { documentName } = req.body;
  const user = req.user?._id || req.user?.id;
  if (!documentName) throw new ApiError(400, "document Name is Required");

  if (!req.file) throw new ApiError(400, "Document file is required");

  const document = await UserDocument.create({
    user: user, // from auth middleware
    documentName,
    document: req.file?.path,
  });

  res.status(201).json({
    success: true,
    message: "Document uploaded successfully",
    document,
  });
});

/* ================== Get User Documents ================== */
export const getMyDocuments = asyncHandler(async (req, res) => {
  const documents = await UserDocument.find({ user: req.user.id }).sort({
    createdAt: -1,
  });

  res.status(200).json({
    success: true,
    documents,
  });
});

/* ================== Delete Document ================== */
export const deleteDocument = asyncHandler(async (req, res) => {
  const document = await UserDocument.findById(req.params.id);

  if (!document) {
    return res.status(404).json({ message: "Document not found" });
  }

  if (document.user.toString() !== req.user.id) {
    return res.status(403).json({ message: "Unauthorized" });
  }
  await deleteFromCloudinary(document?.document);
  await document.deleteOne();

  res.status(200).json({
    success: true,
    message: "Document deleted successfully",
  });
});
