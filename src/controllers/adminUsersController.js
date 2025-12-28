import mongoose from "mongoose";
import asyncHandler from "../middlewares/asyncHandler.js";
import User from "../models/userModel.js";
import Payment from "../models/paymentModel.js";
import Panjiyan from "../models/panjiyanModal.js"

// escape regex
const escapeRegex = (string = "") =>
  string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const PROFILE_STATUS_MAP = {
  "अप्रूव": "approved",
  "पेंडिंग": "pending",
  "ब्लॉक": "rejected",
};

export const getAdminUsers = asyncHandler(async (req, res) => {
  const {
    search,
    maritalStatus,
    gender,
    state,
    paymentStatus,
    profileStatus,
  } = req.query;

  const page = Math.max(Number(req.query.page || 1), 1);
  const limit = Math.max(Number(req.query.limit || 6), 1);
  const skip = (page - 1) * limit;

  const pipeline = [];
  const match = {};

  if (maritalStatus) match.maritalStatus = maritalStatus;
  if (gender) match.gender = gender;
  if (state) match.state = state;

  if (profileStatus && PROFILE_STATUS_MAP[profileStatus]) {
    match.profile_status = PROFILE_STATUS_MAP[profileStatus];
  }

  if (Object.keys(match).length) pipeline.push({ $match: match });

  if (search) {
    const r = new RegExp(escapeRegex(search), "i");
    pipeline.push({
      $match: {
        $or: [
          { name: r },
          { mobileNumber: r },
          { adharNumber: r },
          {
            $expr: {
              $regexMatch: {
                input: { $toString: "$_id" },
                regex: r,
              },
            },
          },
        ],
      },
    });
  }

  pipeline.push(
    {
      $lookup: {
        from: Payment.collection.name,
        localField: "_id",
        foreignField: "user",
        as: "payments",
      },
    },
    {
      $addFields: {
        paymentsCount: { $size: "$payments" },
        capturedCount: {
          $size: {
            $filter: {
              input: "$payments",
              as: "p",
              cond: { $eq: ["$$p.status", "captured"] },
            },
          },
        },
      },
    }
  );

  if (paymentStatus === "पेड") {
    pipeline.push({ $match: { capturedCount: { $gt: 0 } } });
  }
  if (paymentStatus === "पेंडिंग") {
    pipeline.push({
      $match: { paymentsCount: { $gt: 0 }, capturedCount: 0 },
    });
  }
  if (paymentStatus === "अनपेड") {
    pipeline.push({ $match: { paymentsCount: 0 } });
  }

  pipeline.push(
    { $sort: { createdAt: -1 } },
    {
      $facet: {
        meta: [{ $count: "total" }],
        data: [{ $skip: skip }, { $limit: limit }],
      },
    }
  );

  const result = await User.aggregate(pipeline);
  const total = result[0]?.meta[0]?.total || 0;

  const users = result[0].data.map((u) => ({
    _id: u._id,
    name: u.name,
    mobileNumber: u.mobileNumber,
    email: u.email,
    state: u.state,
    maritalStatus: u.maritalStatus,
    profile_status: u.profile_status,
    profileImage: u.profileImage || null, // ✅ image included
    createdAt: u.createdAt,
    paymentsCount: u.paymentsCount,
    isPaid: u.capturedCount > 0,
  }));

  res.json({
    success: true,
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
    data: users,
  });
});


/**
 * Approve user (set profile_status = 'approved')
 * PATCH /admin/control/users/:id/approve
 */
export const approveUser = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  if (user.profile_status === "approved") {
    return res.status(400).json({ success: false, message: "User already approved" });
  }

  user.profile_status = "approved";
  await user.save();

  return res.json({
    success: true,
    message: "User approved",
    user: {
      _id: user._id,
      name: user.name,
      mobileNumber: user.mobileNumber,
      email: user.email,
      state: user.state,
      profile_status: user.profile_status,
      profileImage: user.profileImage || null,
      createdAt: user.createdAt,
    },
  });
});

/**
 * Block user (set profile_status = 'rejected')
 * PATCH /admin/control/users/:id/block
 */
export const blockUser = asyncHandler(async (req, res) => {
  const userId = req.params.id;
  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  if (user.profile_status === "rejected") {
    return res.status(400).json({ success: false, message: "User already blocked/rejected" });
  }

  user.profile_status = "rejected";
  await user.save();

  return res.json({
    success: true,
    message: "User blocked",
    user: {
      _id: user._id,
      name: user.name,
      mobileNumber: user.mobileNumber,
      email: user.email,
      state: user.state,
      profile_status: user.profile_status,
      profileImage: user.profileImage || null,
      createdAt: user.createdAt,
    },
  });
});


export const getUserFullDataById = async (req, res) => {
  try {
    const { id } = req.params;

    // ✅ Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user id",
      });
    }

    // ✅ Fetch User (REMOVE unwanted fields)
    const user = await User.findById(id)
      .select(
        "-password -__v -favorite -interest -interestsByMe -interestsByOthers"
      )
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // ✅ Find related Panjiyan
    let panjiyan = null;

    // 1️⃣ By panjiyan field (if ObjectId)
    if (user.panjiyan && mongoose.Types.ObjectId.isValid(user.panjiyan)) {
      panjiyan = await Panjiyan.findById(user.panjiyan).lean();
    }

    // 2️⃣ By email
    if (!panjiyan && user.email) {
      panjiyan = await Panjiyan.findOne({ email: user.email }).lean();
    }

    // 3️⃣ By mobileNumber
    if (!panjiyan && user.mobileNumber) {
      panjiyan = await Panjiyan.findOne({
        mobileNumber: user.mobileNumber,
      }).lean();
    }

    // ✅ Default Panjiyan (so frontend never breaks)
    const defaultPanjiyan = {
      _id: null,
      profileImage: "",
      name: "",
      email: "",
      mobileNumber: "",
      gender: "",
      age: null,
      birthDate: "",
      birthTime: "",
      birthPlace: "",
      maritalStatus: "",
      country: "भारत",
      state: "",
      district: "",
      city: "",
      pincode: "",
      residency: "",
      heightInCm: "",
      bloodGroup: "Unknown",
      mangalik: false,
      sharirikDosh: false,
      sharirikDoshDetail: "",
      fatherName: "",
      motherName: "",
      upjati: "",
      upjatiBandhan: false,
      nijVanshText: "",
      mamaVanshText: "",
      nakshatra: "",
      highestEducation: "",
      educationDetails: "",
      workType: "",
      profession: "",
      professionDetails: "",
      annualIncome: "",
      afterMarriage: "",
      previousRelations: {},
      contactReferences: [],
      createdAt: null,
      updatedAt: null,
    };

    return res.status(200).json({
      success: true,
      user, // 👈 PURE USER OBJECT
      panjiyan: panjiyan ? { ...defaultPanjiyan, ...panjiyan } : null,
    });
  } catch (error) {
    console.error("GET USER FULL DATA ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};