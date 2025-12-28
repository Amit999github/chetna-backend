import mongoose from "mongoose";

const templateSchema = new mongoose.Schema(
  {
    year: {
      type: String,
      required: true,
    },
    aayojanplace: {
      type: String,
      required: true,
    },
    aayojandate: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

const Template = mongoose.model("Template", templateSchema);
export default Template;
