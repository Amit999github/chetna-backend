import asyncHandler from "../middlewares/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import Panjiyan from "../models/panjiyanModal.js";
import User from "../models/userModel.js";

// ---------------------------------
// new panjiyan controller
// ---------------------------------
export const newPanjiyan = asyncHandler(async (req, res) => {
  const user = req.user;

  if (!user) throw new ApiError(401, "यूज़र प्रमाणित नहीं है");
  if (!req.file) {
    throw new ApiError(400, "प्रोफ़ाइल फोटो आवश्यक है!");
  }

  let { previousRelations, contactReferences, ...rest } = req.body;

  // Convert strings → object / array
  if (typeof previousRelations === "string") {
    previousRelations = JSON.parse(previousRelations);
  }

  if (typeof contactReferences === "string") {
    contactReferences = JSON.parse(contactReferences);
  }

  const panjiyan = await Panjiyan.create({
    ...rest,
    previousRelations,
    contactReferences,
    profileImage: req.file.path,
  });
  const updateUser = await User.findByIdAndUpdate(
    user._id,
    { panjiyan: panjiyan?._id },
    { new: true }
  );

  if (!updateUser) throw new ApiError(404, "यूज़र नहीं मिला");

  res.status(201).json({
    success: true,
    message: "पंजीयन सफलतापूर्वक दर्ज किया गया!",
    panjiyan,
  });
});

export const panjiyan = asyncHandler(async (req, res) => {
  const { _id } = req.params;
  if (!_id) throw new ApiError(400, "पंजीयन आईडी आवश्यक है");

  const panjiyan = await Panjiyan.findById(_id);

  if (!panjiyan) {
    throw new ApiError(404, "पंजीयन नहीं मिला");
  }

  res.status(200).json({
    success: true,
    panjiyan,
  });
});
export const getPanjiyanRecords = asyncHandler(async (req, res) => {
  let {
    page = 1,
    limit = 10,

    name,
    email,
    mobileNumber,
    gender,
    maritalStatus,
    district,
    highestEducation,
    profession,

    year,
    fromDate,
    toDate,

    sortBy = "createdAt",
    order = "desc",
  } = req.query;

  page = Number(page);
  limit = Number(limit);

  const filter = {};

  // FILTERS
  if (name) filter.name = { $regex: name, $options: "i" };
  if (email) filter.email = { $regex: email, $options: "i" };
  if (mobileNumber)
    filter.mobileNumber = { $regex: mobileNumber, $options: "i" };

  if (gender) filter.gender = gender;
  if (maritalStatus) filter.maritalStatus = maritalStatus;
  if (district) filter.district = { $regex: district, $options: "i" };
  if (highestEducation)
    filter.highestEducation = { $regex: highestEducation, $options: "i" };
  if (profession) filter.profession = { $regex: profession, $options: "i" };

  // YEAR FILTER (createdAt)
  if (year) {
    filter.createdAt = {
      $gte: new Date(`${year}-01-01T00:00:00.000Z`),
      $lte: new Date(`${year}-12-31T23:59:59.999Z`),
    };
  }

  // FROM–TO DATE FILTER
  if (fromDate || toDate) {
    filter.createdAt = {};

    if (fromDate) {
      filter.createdAt.$gte = new Date(new Date(fromDate).setHours(0, 0, 0, 0));
    }
    if (toDate) {
      filter.createdAt.$lte = new Date(
        new Date(toDate).setHours(23, 59, 59, 999)
      );
    }
  }

  // SORT
  const sortOrder = order === "asc" ? 1 : -1;
  const sort = { [sortBy]: sortOrder };

  // PAGINATION
  const skip = (page - 1) * limit;

  // DB QUERY
  const data = await Panjiyan.find(filter).sort(sort).skip(skip).limit(limit);

  const total = await Panjiyan.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);

  return res.json({
    success: true,
    data,
    meta: {
      total,
      page,
      limit,
      totalPages,
    },
  });
});
