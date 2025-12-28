import mongoose from "mongoose";

const photoSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    photo: {
      type: String, // Cloudinary / S3 / any image URL
      required: true,
    },
  },
  {
    timestamps: true, // createdAt & updatedAt auto
  }
);

const Photo = mongoose.model("Photo", photoSchema);

export default Photo;
