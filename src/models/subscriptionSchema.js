// src/models/subscriptionModel.js
import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    planName: { type: String, required: true },
    mahilaPlan: { type: Number, required: true },
    purushPlan: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

const Subscription = mongoose.model("Subscription", subscriptionSchema);
export default Subscription;
