import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const { Schema } = mongoose;

/* ------------------ CHILD SCHEMA ------------------ */
const childSchema = new Schema(
  {
    son: { type: Boolean, default: false },
    sonAge: {
      type: Number,
      min: 0,
      validate: {
        validator: function (v) {
          if (this.son) return typeof v === "number" && v >= 0;
          return true;
        },
        message:
          "sonAge is required and must be non-negative when son is true.",
      },
    },
    daughter: { type: Boolean, default: false },
    daughterAge: {
      type: Number,
      min: 0,
      validate: {
        validator: function (v) {
          if (this.daughter) return typeof v === "number" && v >= 0;
          return true;
        },
        message:
          "daughterAge is required and must be non-negative when daughter is true.",
      },
    },
  },
  { _id: false }
);

/* ------------------ PREVIOUS RELATIONS ------------------ */
const previousRelationsSchema = new Schema(
  {
    purvPatiName: { type: String, trim: true },
    purvPatniName: { type: String, trim: true },
    purvSasurName: { type: String, trim: true },
    previousAddress: { type: String, trim: true },
    talakProof: { type: [String], default: [] },
  },
  { _id: false }
);

/* ------------------ CONTACT REFERENCE (NEW FIELD) ------------------ */
const contactReferenceSchema = new Schema(
  {
    name: { type: String, trim: true },
    relationWithUser: { type: String, trim: true },
    address: { type: String, trim: true },
    mobileNumber: {
      type: String,
    },
  },
  { _id: false }
);

/* ------------------ USER SCHEMA ------------------ */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    role: { type: String, enum: ["user", "admin"], default: "user" },
    password: { type: String, required: true, minlength: 6 },

    mobileNumber: { type: String },

    isSubscription: { type: Boolean, default: false },
    profileFor: { type: String },
    gender: { type: String },
    age: { type: Number },
    birthDate: { type: Date },
    maritalStatus: { type: String },
    panjiyan: { type: String, default: null },
    country: { type: String },
    state: { type: String },
    district: { type: String },
    city: { type: String },

    highestEducation: { type: String },
    educationDetails: { type: String },

    workType: { type: String },
    profession: { type: String },
    professionDetails: { type: String },

    monthlyIncome: { type: String },

    profileImage: { type: String },

    favorite: [{ type: Schema.Types.ObjectId, ref: "User" }],
    interest: [{ type: Schema.Types.ObjectId, ref: "User" }],

    subscriptionStatus: { type: Boolean, default: false },
    subscriptionAmount: { type: Number, default: 0 },
    subscriptionStartDate: { type: Date, default: null },
    subscriptionExpiryDate: { type: Date, default: null },

    payments: [{ type: Schema.Types.ObjectId, ref: "Payment" }],

    fatherName: { type: String, trim: true },
    motherName: { type: String, trim: true },

    address: { type: String, trim: true },
    pincode: {
      type: String,

      default: null,
    },

    interestsByMe: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    interestsByOthers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    residency: { type: String },

    birthTime: { type: Date },
    birthPlace: { type: String, trim: true },

    heightInCm: { type: Number },
    bloodGroup: {
      type: String,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"],
      default: "Unknown",
    },

    mangalik: { type: Boolean, default: false },
    sharirikDosh: { type: Boolean, default: false },
    sharirikDoshDetail: { type: String, required: false, trim: true },
    adharNumber: {
      type: String,
      unique: true,
    },
    adharImgs: {
      type: String,
    },
    upjati: { type: String },
    upjatiBandhan: { type: Boolean, default: false },

    nijVanshText: { type: String },
    mamaVanshText: { type: String },
    accountStatus: {
      type: String,
      enum: ["active", "deactivated", "deleted"],
      default: "active",
    },
    blockedUsers: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    deactivationReason: { type: String, trim: true },
    nakshatra: { type: String },

    santan: { type: [childSchema], default: [] },

    previousRelations: { type: previousRelationsSchema, default: {} },

    previousReferenceDoc: {
      type: Schema.Types.ObjectId,
      ref: "PreviousRelation",
    },
    profile_status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },

    /* ⭐ NEW FIELD from IMAGE (3 Contact Persons) */
    contactReferences: {
      type: [contactReferenceSchema],
      default: [],
      validate: {
        validator: function (arr) {
          return arr.length <= 3;
        },
        message: "Maximum 3 contact references allowed.",
      },
    },
  },
  { timestamps: true }
);
userSchema.index({ name: "text", email: "text", mobileNumber: "text", city: "text", state: "text"});

/* Password Hash */
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

/* Compare Password */
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);
export default User;
