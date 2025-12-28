import mongoose from "mongoose";

const refundSchema = new mongoose.Schema(
  {
    id: { type: String },
    entity: { type: String },
    amount: { type: Number },
    currency: { type: String },
    status: { type: String },
    notes: { type: mongoose.Schema.Types.Mixed },
    created_at: { type: Number },
    processed_at: { type: Date },
    raw: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false }
);

const cardSchema = new mongoose.Schema(
  {
    id: String,
    last4: String,
    network: String,
    type: String,
    issuer: String,
    international: Boolean,
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Order-level info (created on create-order)
    amount: { type: Number, required: true }, // in paise or rupees? we store in paise for accuracy
    currency: { type: String, default: "INR" },
    receipt: { type: String },
    razorpayOrderId: { type: String, index: true },

    // Payment-level info (filled after verification / fetch)
    razorpayPaymentId: { type: String, index: true },
    razorpaySignature: { type: String },
    status: { type: String, enum: ["order_created","created","failed","captured","refunded","partial_refund","authorized","reversed","unknown"], default: "order_created" },

    method: { type: String }, // card, netbanking, upi, wallet, emi...
    captured: { type: Boolean },
    description: { type: String },
    email: { type: String },
    contact: { type: String },

    card: cardSchema,
    vpa: { type: String }, // for upi
    bank: { type: String },
    wallet: { type: String },

    amount_refunded: { type: Number, default: 0 },
    refunds: [refundSchema],

    fee: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },

    error_code: { type: String },
    error_description: { type: String },

    // raw response - keep full razorpay object for auditing/debugging
    raw: { type: mongoose.Schema.Types.Mixed },

    // subscription metadata (optional)
    isSubscriptionPurchase: { type: Boolean, default: false },
    subscriptionDays: { type: Number, default: null },

    // bookkeeping
    createdAtRzp: { type: Number }, // created_at from razorpay (epoch)
    processedAt: { type: Date },

  },
  { timestamps: true }
);

const Payment = mongoose.model("Payment", paymentSchema);
export default Payment;
