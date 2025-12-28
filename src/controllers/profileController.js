// controllers/profileController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import User from "../models/userModel.js";
import Panjiyan from "../models/panjiyanModal.js";
import ApiError from "../utils/ApiError.js";
import multer from "multer";
import { storage, cloudinary } from "../utils/cloudinary.js";

const upload = multer({ storage });
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const getProfiles = asyncHandler(async (req, res) => {
  const loggedInUser = req.user;
  if (!loggedInUser) {
    throw new ApiError(401, "Unauthorized");
  }

  // Pagination
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(1, Number(req.query.limit) || 10);
  const skip = (page - 1) * limit;

  // Gender Logic (opposite gender)
  const rawGender = (loggedInUser.gender || "").toString().trim().toLowerCase();
  const maleKeywords = ["male", "पुरुष", "m", "लड़का", "पुरूष"];
  const femaleKeywords = ["female", "महिला", "f", "लड़की"];

  let oppositeGenders = [];
  if (maleKeywords.includes(rawGender)) oppositeGenders = femaleKeywords;
  else if (femaleKeywords.includes(rawGender)) oppositeGenders = maleKeywords;

  // Subscription check
  const now = new Date();
  const isSubscribed =
    loggedInUser.subscriptionStatus === true &&
    loggedInUser.subscriptionExpiryDate &&
    new Date(loggedInUser.subscriptionExpiryDate) > now;

  // Base query
  const baseQuery = {
    _id: { $ne: loggedInUser._id, $nin: loggedInUser.blockedUsers || [] },
  };
  if (oppositeGenders.length > 0) baseQuery.gender = { $in: oppositeGenders };

  // Search (q)
  const rawQ = (req.query.q || "").toString().trim();
  const useTextSearch = rawQ.length > 0;

  // Helper: fields to regex-search (fallback)
  const regexFields = [
    "name",
    "state",
    "district",
    "city",
    "profession",
    "highestEducation",
    "workType",
    "email",
  ];

  let allProfiles = [];
  let total = 0;
  let usedSearch = null; // 'text' | 'regex' | null

  if (useTextSearch && rawQ.length >= 3) {
    // Try text search first (if query length >= 3)
    const textQuery = { ...baseQuery, $text: { $search: rawQ } };

    // count
    total = await User.countDocuments(textQuery);

    if (total > 0) {
      // fetch by textScore then createdAt
      allProfiles = await User.find(textQuery)
        .select({ score: { $meta: "textScore" } })
        .sort({ score: { $meta: "textScore" }, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec();

      usedSearch = "text";
    } else {
      // No results from text search — fall back to regex (below)
      usedSearch = null;
    }
  }

  if ((!useTextSearch && rawQ.length > 0) || usedSearch === null) {
    // Either user used short query (<3) or text search returned no result -> fallback to regex across fields
    if (rawQ.length > 0) {
      const safe = escapeRegex(rawQ);
      const re = new RegExp(safe, "i");

      const orConditions = regexFields.map((f) => ({ [f]: re }));

      const regexQuery = { ...baseQuery, $or: orConditions };

      total = await User.countDocuments(regexQuery);

      allProfiles = await User.find(regexQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec();

      usedSearch = "regex";
    } else {
      // No search term at all: normal browse
      total = await User.countDocuments(baseQuery);
      allProfiles = await User.find(baseQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec();

      usedSearch = null;
    }
  }

  // Format output (hide private fields for non-subscribers)
  const formattedProfiles = allProfiles.map((u) => {
    if (!isSubscribed) {
      const {
        password,
        email,
        mobileNumber,
        biodata,
        subscriptionAmount,
        subscriptionStartDate,
        subscriptionExpiryDate,
        __v,
        score,
        ...safeUser
      } = u;
      return safeUser;
    } else {
      const { password, __v, score, ...safeUser } = u;
      return safeUser;
    }
  });

  return res.json({
    success: true,
    subscription: isSubscribed,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    query: rawQ || undefined,
    usedSearch, // helps debugging on client which method was used
    profiles: formattedProfiles,
  });
});

export const getRecommendations = asyncHandler(async (req, res) => {
  const loggedInUser = req.user;
  if (!loggedInUser) throw new ApiError(401, "Unauthorized");

  // Subscription check (force)
  const now = new Date();
  const isSubscribed =
    loggedInUser.subscriptionStatus === true &&
    loggedInUser.subscriptionExpiryDate &&
    new Date(loggedInUser.subscriptionExpiryDate) > now;

  if (!isSubscribed) {
    throw new ApiError(403, "Please subscribe to view recommendations");
  }

  // opposite gender logic
  const rawGender = (loggedInUser.gender || "").toLowerCase().trim();
  const maleKeywords = ["male", "पुरुष", "m", "लड़का", "पुरूष"];
  const femaleKeywords = ["female", "महिला", "f", "लड़की"];

  let oppositeGenders = [];
  if (maleKeywords.includes(rawGender)) oppositeGenders = femaleKeywords;
  else if (femaleKeywords.includes(rawGender)) oppositeGenders = maleKeywords;

  const limit = Math.max(1, Number(req.query.limit) || 10);

  const matchStage = { _id: { $ne: loggedInUser._id } };
  if (oppositeGenders.length > 0) matchStage.gender = { $in: oppositeGenders };

  // aggregation pipeline
  const pipeline = [
    { $match: matchStage },

    {
      $addFields: {
        matchCity: { $cond: [{ $eq: ["$city", loggedInUser.city] }, 1, 0] },
        matchState: { $cond: [{ $eq: ["$state", loggedInUser.state] }, 1, 0] },
        matchProfession: {
          $cond: [{ $eq: ["$profession", loggedInUser.profession] }, 1, 0],
        },
        matchEducation: {
          $cond: [
            { $eq: ["$highestEducation", loggedInUser.highestEducation] },
            1,
            0,
          ],
        },
        subscriptionBoost: {
          $cond: [{ $eq: ["$subscriptionStatus", true] }, 1, 0],
        },
      },
    },

    // weighted scoring
    {
      $addFields: {
        score: {
          $add: [
            { $multiply: ["$matchCity", 5] },
            { $multiply: ["$matchState", 3] },
            { $multiply: ["$matchProfession", 2] },
            { $multiply: ["$matchEducation", 1] },
            { $multiply: ["$subscriptionBoost", 1] },
          ],
        },
      },
    },

    { $sort: { score: -1, createdAt: -1 } },
    { $limit: limit },

    // full data (just hide secret fields)
    {
      $project: {
        password: 0,
        __v: 0,
      },
    },
  ];

  const results = await User.aggregate(pipeline);

  return res.json({
    success: true,
    total: results.length,
    recommendations: results,
    message: "Subscription active — showing full recommended profiles",
  });
});

function escapeRegex01(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Add this function to your controller file
export const getFavorites = asyncHandler(async (req, res) => {
  const loggedInUser = req.user;
  if (!loggedInUser) throw new ApiError(401, "Unauthorized");

  // First try to get favorite IDs from either field name
  let favoriteIds = [];
  if (Array.isArray(loggedInUser.favorite) && loggedInUser.favorite.length) {
    favoriteIds = loggedInUser.favorite;
  } else if (
    Array.isArray(loggedInUser.favorites) &&
    loggedInUser.favorites.length
  ) {
    favoriteIds = loggedInUser.favorites;
  } else {
    // Try to populate if the schema uses ref and favorites are populated as docs
    try {
      // This will work only if loggedInUser is a mongoose document (not lean) and schema has ref
      await loggedInUser.populate({ path: "favorite", select: "_id" });
      if (
        Array.isArray(loggedInUser.favorite) &&
        loggedInUser.favorite.length
      ) {
        favoriteIds = loggedInUser.favorite.map((f) =>
          typeof f === "object" ? f._id : f
        );
      }
    } catch (e) {
      // ignore populate errors
    }
  }

  // If still empty -> return empty result (matching your expected output)
  if (!favoriteIds || favoriteIds.length === 0) {
    return res.json({
      success: true,
      subscription:
        loggedInUser.subscriptionStatus === true &&
        loggedInUser.subscriptionExpiryDate &&
        new Date(loggedInUser.subscriptionExpiryDate) > new Date(),
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 0,
      favorites: [],
      message: "No favorites added yet",
    });
  }

  // Pagination
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(1, Number(req.query.limit) || 10);
  const skip = (page - 1) * limit;

  // Subscription check
  const now = new Date();
  const isSubscribed =
    loggedInUser.subscriptionStatus === true &&
    loggedInUser.subscriptionExpiryDate &&
    new Date(loggedInUser.subscriptionExpiryDate) > now;

  // Base query: fetch documents whose _id in favoriteIds (and exclude self just in case)
  const baseQuery = {
    _id: { $in: favoriteIds.map((id) => id.toString()), $ne: loggedInUser._id },
  };

  // Search (optional) - same fields as getProfiles fallback regex search
  const rawQ = (req.query.q || "").toString().trim();
  const useTextSearch = rawQ.length > 0;
  const regexFields = [
    "name",
    "state",
    "district",
    "city",
    "profession",
    "highestEducation",
    "workType",
    "email",
  ];

  let allProfiles = [];
  let total = 0;
  let usedSearch = null;

  if (useTextSearch && rawQ.length >= 3) {
    // text search if index exists
    const textQuery = { ...baseQuery, $text: { $search: rawQ } };
    total = await User.countDocuments(textQuery);
    if (total > 0) {
      allProfiles = await User.find(textQuery)
        .select({ score: { $meta: "textScore" } })
        .sort({ score: { $meta: "textScore" }, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec();
      usedSearch = "text";
    } else {
      usedSearch = null; // fall back
    }
  }

  if ((!useTextSearch && rawQ.length > 0) || usedSearch === null) {
    if (rawQ.length > 0) {
      const safe = escapeRegex01(rawQ);
      const re = new RegExp(safe, "i");
      const orConditions = regexFields.map((f) => ({ [f]: re }));
      const regexQuery = { ...baseQuery, $or: orConditions };

      total = await User.countDocuments(regexQuery);
      allProfiles = await User.find(regexQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec();

      usedSearch = "regex";
    } else {
      // no search -> normal favorites fetch
      total = await User.countDocuments(baseQuery);
      allProfiles = await User.find(baseQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec();
      usedSearch = null;
    }
  }

  // Format results: hide private fields for non-subscribers
  const formattedProfiles = allProfiles.map((u) => {
    // always strip password if present
    if (!isSubscribed) {
      const {
        password,
        email,
        mobileNumber,
        biodata,
        subscriptionAmount,
        subscriptionStartDate,
        subscriptionExpiryDate,
        __v,
        score,
        ...safeUser
      } = u;
      return safeUser;
    } else {
      const { password, __v, score, ...safeUser } = u;
      return safeUser;
    }
  });

  return res.json({
    success: true,
    subscription: isSubscribed,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    query: rawQ || undefined,
    usedSearch,
    favorites: formattedProfiles,
  });
});

//-------------------
// uploadBioData
// POST /api/profiles/bio-data

export const uploadBioData = asyncHandler(async (req, res) => {
  const loggedInUser = req.user;
  if (!loggedInUser) throw new ApiError(401, "Unauthorized");

  const existingUser = await User.findById(req.user._id);
  if (!existingUser) throw new ApiError(404, "User not found");

  // Handle both uploads in one call
  upload.fields([
    { name: "talakProof", maxCount: 1 },
    { name: "adharImgs", maxCount: 1 },
  ])(req, res, async (err) => {
    if (err) {
      console.log(err);
      throw new ApiError(400, "File upload failed");
    }

    // talakProof array
    const oldTalakProofs = existingUser.previousRelations?.talakProof || [];
    const newTalakProof = req.files?.talakProof?.[0]?.path;
    if (newTalakProof) oldTalakProofs.push(newTalakProof);

    // adharImgs string
    let adharImgUrl = existingUser.adharImgs || null;
    const newAdharImg = req.files?.adharImgs?.[0]?.path;
    if (newAdharImg) adharImgUrl = newAdharImg;

    // Convert birthTime if provided
    if (req.body.birthTime) {
      req.body.birthTime = new Date(`1970-01-01T${req.body.birthTime}:00`);
    }

    // Merge updated data
    const updatedData = {
      ...req.body,
      adharImgs: adharImgUrl,
      previousRelations: {
        ...(existingUser.previousRelations?.toObject?.() || {}),
        ...(req.body.previousRelations || {}),
        talakProof: oldTalakProofs,
      },
    };

    // Save updated user
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      updatedData,
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: "बायोडाटा सफलतापूर्वक जोड़ा गया!",
      data: updatedUser,
    });
  });
});

export const bioData = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const loggedInUser = req.user;

  if (!loggedInUser) {
    throw new ApiError(401, "Unauthorized");
  }

  const user = await User.findById(id).select("-password -role");
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // 🟡 Case: No biodata yet
  if (!user.panjiyan) {
    return res.status(200).json({
      success: true,
      biodata: null, // ✅ CONSISTENT KEY
      message: "No biodata found",
    });
  }

  const panjiyan = await Panjiyan.findById(user?.panjiyan);
  if (!panjiyan) {
    return res.status(200).json({
      success: true,
      biodata: null,
      message: "No biodata found",
    });
  }

  // 🟢 Case: Biodata exists
  res.status(200).json({
    success: true,
    biodata: panjiyan,
  });
});
// ------------------------

// ------------------------
// Update Profile
// PATCH /api/profiles/update/profile
// ------------------------
export const updateProfile = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    mobileNumber,
    profileFor,
    gender,
    age,
    birthDate,
    maritalStatus,
    country,
    state,
    district,
    city,
    highestEducation,
    educationDetails,
    workType,
    profession,
    professionDetails,
    annualIncome,
    afterMarriage,
  } = req.body;

  // 1️⃣ Fetch existing user
  const existingUser = await User.findById(req.user._id);
  if (!existingUser) throw new ApiError(404, "User not found");

  // 2️⃣ Build updateData safely (use AND, not OR)
  const updateData = {};
  Object.entries({
    name,
    email,
    mobileNumber,
    profileFor,
    gender,
    age,
    birthDate,
    maritalStatus,
    country,
    state,
    district,
    city,
    highestEducation,
    educationDetails,
    workType,
    profession,
    professionDetails,
    annualIncome,
    afterMarriage,
  }).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      updateData[key] = value;
    }
  });

  // 3️⃣ Handle image upload from multer-storage-cloudinary
  const newPublicId = req.file?.filename || req.file?.public_id || null;
  const newUrl = req.file?.path || req.file?.secure_url || null;

  // 4️⃣ Remove old image
  if (req.file) {
    try {
      if (existingUser.profilePublicId) {
        await deleteFromCloudinary(existingUser.profilePublicId);
      } else if (existingUser.profileImage) {
        const oldId = getPublicIdFromUrl(existingUser.profileImage);
        if (oldId) await deleteFromCloudinary(oldId);
      }
    } catch (err) {
      console.warn("Failed deleting old user image:", err.message);
    }
  }

  // 5️⃣ Set new image fields
  if (newUrl) updateData.profileImage = newUrl;
  if (newPublicId) updateData.profilePublicId = newPublicId;

  // 6️⃣ Update user
  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updateData },
    { new: true }
  ).select("-password");

  return res.json({
    success: true,
    user: updatedUser,
    message: "Profile updated successfully",
  });
});
