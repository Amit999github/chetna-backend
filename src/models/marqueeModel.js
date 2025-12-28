import mongoose from "mongoose";

const marqueeSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: [true, "Marquee text is required"],
      trim: true,
    },

    expiryAt: {
      type: Date,
      required: [true, "Expiry date is required"],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

/* ❌ Prevent past expiry date on save */
marqueeSchema.pre("save", function (next) {
  if (this.expiryAt < new Date()) {
    return next(new Error("Expiry date cannot be in the past"));
  }
  next();
});

/* ❌ Prevent past expiry date on update */
marqueeSchema.pre("findOneAndUpdate", function (next) {
  const update = this.getUpdate();
  if (update.expiryAt && update.expiryAt < new Date()) {
    return next(new Error("Expiry date cannot be in the past"));
  }
  next();
});

const Marquee = mongoose.model("Marquee", marqueeSchema);
export default Marquee;
