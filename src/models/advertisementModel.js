// models/advertisementModel.js
import mongoose from "mongoose";

const advertiseSchema = new mongoose.Schema(
  {
    advertiseImage: {
      type: String,
      required: false,
    }, // store secure_url

    advertisePublicId: {
      type: String,
      required: false,
    }, // store cloudinary public_id

    typeOfAdvertise: {
      type: String,
      required: true,
      enum: ["main", "package"],
      unique: true, // ensures only one doc per type
    },
  },
  { timestamps: true }
);

const Advertise = mongoose.model("Advertise", advertiseSchema);
export default Advertise;
