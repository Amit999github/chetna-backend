import mongoose from "mongoose";

const userDocumentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    documentName: {
      type: String,
      required: true,
      trim: true,
    },
    document: {
      type: String,
    },
  },
  { timestamps: true }
);

export default mongoose.model("UserDocument", userDocumentSchema);
