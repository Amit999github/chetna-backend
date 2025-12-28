// models/galleryModel.js
import mongoose from "mongoose";

const gallerySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true, // optional
    },

    galleryImage: {
      type: String, // cloudinary secure_url
      required: [true, "Gallery image is required"],
    },

    galleryPublicId: {
      type: String, // cloudinary public_id
    },
    assetType: {
      type: String, // "image" or "video"
      default: "image",
    },
    expiryAt: {
      type: Date,
      required: [true, "Expiry date is required"],
    },
  },
  { timestamps: true }
);

// Prevent saving past expiry date
gallerySchema.pre("save", function (next) {
  if (this.expiryAt < new Date()) {
    return next(new Error("Expiry date cannot be in the past"));
  }
  next();
});

// Prevent updating to past expiry date
gallerySchema.pre("findOneAndUpdate", function (next) {
  const update = this.getUpdate();
  if (update.expiryAt && update.expiryAt < new Date()) {
    return next(new Error("Expiry date cannot be in the past"));
  }
  next();
});

const Gallery = mongoose.model("Gallery", gallerySchema);
export default Gallery;
