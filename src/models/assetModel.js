// models/assetModel.js
import mongoose from "mongoose";

const assetSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true, // optional
    },

    assetImage: {
      type: String, // cloudinary secure_url
      required: [true, "Asset image is required"],
    },

    assetPublicId: {
      type: String, // cloudinary public_id
    },
    assetType: {
      type: String, // "image" or "video"
      default: "image",
    }
  },
  { timestamps: true }
);

const Asset = mongoose.model("Asset", assetSchema);
export default Asset;
