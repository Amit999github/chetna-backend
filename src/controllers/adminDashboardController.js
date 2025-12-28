// controllers/adminDashboardController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import User from "../models/userModel.js";
import Payment from "../models/paymentModel.js";

const STATES = ["मध्य प्रदेश", "उत्तर प्रदेश", "छत्तीसगढ़"];

export const getStateDashboard = asyncHandler(async (req, res) => {

  /* ======================================================
     CONFIG
  ====================================================== */
  const amountUnit = (req.query.amountUnit || "paise").toLowerCase();
  const divisor = amountUnit === "rupee" ? 1 : 100;

  // now and startOfTomorrow used for "not today" check
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

  /* ======================================================
     ACTIVE USERS (GLOBAL)
     Condition:
       subscriptionStatus === true
       AND subscriptionExpiryDate is NOT today (i.e. >= startOfTomorrow)
  ====================================================== */
  const [activeUsersCount, totalUsers] = await Promise.all([
    User.countDocuments({
      subscriptionStatus: true,
      subscriptionExpiryDate: { $gte: startOfTomorrow }, // ensures expiry is not today
    }),
    User.countDocuments({}),
  ]);

  const activeUsersPercentage =
    totalUsers === 0 ? 0 : Number(((activeUsersCount / totalUsers) * 100).toFixed(2));

  // Optional: list of active users (basic fields). Limit to 100 to avoid huge payloads.
  const activeUsers = await User.find(
    {
      subscriptionStatus: true,
      subscriptionExpiryDate: { $gte: startOfTomorrow },
    },
    {
      name: 1,
      gender: 1,
      state: 1,
      subscriptionExpiryDate: 1,
    }
  )
    .sort({ subscriptionExpiryDate: 1 })
    .limit(100)
    .lean();

  /* ======================================================
     1) STATE-WISE REGISTRATIONS
  ====================================================== */
  const regByStateAgg = await User.aggregate([
    { $match: { state: { $in: STATES } } },
    { $group: { _id: "$state", count: { $sum: 1 } } },
  ]);

  const registrationsByState = {};
  STATES.forEach(s => registrationsByState[s] = 0);
  regByStateAgg.forEach(r => registrationsByState[r._id] = r.count);

  /* ======================================================
     2) REGISTRATION BY STATE + GENDER
  ====================================================== */
  const regByGenderAgg = await User.aggregate([
    { $match: { state: { $in: STATES } } },
    {
      $group: {
        _id: { state: "$state", gender: "$gender" },
        count: { $sum: 1 },
      },
    },
  ]);

  const registrationsByStateAndGender = {};
  STATES.forEach(s => registrationsByStateAndGender[s] = { महिला: 0, पुरुष: 0, अन्य: 0 });

  regByGenderAgg.forEach(r => {
    const g = (r._id.gender || "").toLowerCase();
    if (g === "female" || g === "महिला") registrationsByStateAndGender[r._id.state].महिला += r.count;
    else if (g === "male" || g === "पुरुष") registrationsByStateAndGender[r._id.state].पुरुष += r.count;
    else registrationsByStateAndGender[r._id.state].अन्य += r.count;
  });

  /* ======================================================
     3) NET REVENUE (AMOUNT − REFUNDS)
  ====================================================== */
  const revenueAgg = await Payment.aggregate([
    {
      $match: {
        $or: [{ status: "captured" }, { captured: true }],
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "user",
        foreignField: "_id",
        as: "userDoc",
      },
    },
    { $unwind: "$userDoc" },
    { $match: { "userDoc.state": { $in: STATES } } },

    { $addFields: { refundsArray: { $ifNull: ["$refunds", []] } } },
    {
      $addFields: {
        refundFromArray: {
          $reduce: {
            input: "$refundsArray",
            initialValue: 0,
            in: { $add: ["$$value", { $ifNull: ["$$this.amount", 0] }] },
          },
        },
      },
    },
    {
      $addFields: {
        refundFinal: {
          $cond: [
            { $gt: ["$amount_refunded", 0] },
            "$amount_refunded",
            "$refundFromArray",
          ],
        },
      },
    },
    {
      $addFields: {
        netAmount: {
          $subtract: [{ $ifNull: ["$amount", 0] }, { $ifNull: ["$refundFinal", 0] }],
        },
      },
    },
    {
      $group: {
        _id: { state: "$userDoc.state", gender: "$userDoc.gender" },
        totalNetAmount: { $sum: "$netAmount" },
      },
    },
    {
      $project: {
        _id: 0,
        state: "$_id.state",
        gender: "$_id.gender",
        totalNetAmount: { $divide: ["$totalNetAmount", divisor] },
      },
    },
  ]);

  /* ======================================================
     4) STRUCTURE REVENUE DATA
  ====================================================== */
  const revenueByStateAndGender = {};
  STATES.forEach(s => revenueByStateAndGender[s] = { महिला: 0, पुरुष: 0, अन्य: 0 });

  revenueAgg.forEach(r => {
    const g = (r.gender || "").toLowerCase();
    if (g === "female" || g === "महिला") revenueByStateAndGender[r.state].महिला += r.totalNetAmount;
    else if (g === "male" || g === "पुरुष") revenueByStateAndGender[r.state].पुरुष += r.totalNetAmount;
    else revenueByStateAndGender[r.state].अन्य += r.totalNetAmount;
  });

  STATES.forEach(s => {
    Object.keys(revenueByStateAndGender[s]).forEach(k => {
      revenueByStateAndGender[s][k] = Number(revenueByStateAndGender[s][k].toFixed(2));
    });
  });

  /* ======================================================
     5) TOTAL REVENUE (ALL STATES)
  ====================================================== */
  const totalRevenue = {
    male: 0,
    female: 0,
    overall: 0,
  };

  STATES.forEach(s => {
    totalRevenue.male += revenueByStateAndGender[s].पुरुष;
    totalRevenue.female += revenueByStateAndGender[s].महिला;
  });

  totalRevenue.overall = Number((totalRevenue.male + totalRevenue.female).toFixed(2));
  totalRevenue.male = Number(totalRevenue.male.toFixed(2));
  totalRevenue.female = Number(totalRevenue.female.toFixed(2));

  /* ======================================================
     6) COMPARISON & CHART DATA
  ====================================================== */
  const stateWiseRevenueComparison = {};
  STATES.forEach(s => {
    stateWiseRevenueComparison[s] = {
      पुरुष: revenueByStateAndGender[s].पुरुष,
      महिला: revenueByStateAndGender[s].महिला,
    };
  });

  const flatRevenueComparison = STATES.flatMap(s => ([
    { state: s, gender: "पुरुष", revenue: revenueByStateAndGender[s].पुरुष },
    { state: s, gender: "महिला", revenue: revenueByStateAndGender[s].महिला },
  ]));

  const chartDatasets = {
    revenueComparisonBar: {
      labels: STATES,
      datasets: [
        { label: "पुरुष (₹)", data: STATES.map(s => revenueByStateAndGender[s].पुरुष) },
        { label: "महिला (₹)", data: STATES.map(s => revenueByStateAndGender[s].महिला) },
      ],
    },
  };

  /* ======================================================
     FINAL RESPONSE
  ====================================================== */
  res.status(200).json({
    success: true,
    meta: {
      amountUnitUsed: amountUnit,
    },
    data: {
      // ACTIVE USERS SUMMARY
      activeUsersCount,
      totalUsers,
      activeUsersPercentage,
      activeUsers, // limited list (max 100) — remove .limit if you want all (not recommended)

      // EXISTING DASHBOARD DATA
      registrationsByState,
      registrationsByStateAndGender,
      revenueByStateAndGender,
      stateWiseRevenueComparison,
      flatRevenueComparison,
      totalRevenue,
      chartDatasets,
    },
  });
});

export const getUsersByStateAndGender = asyncHandler(async (req, res) => {
  const stateParam = req.params.state;
  if (!stateParam) {
    return res.status(400).json({
      success: false,
      message: "State param required",
    });
  }

  /* ===================== PAGINATION (ONLY FOR PAYMENTS) ===================== */
  const page = Math.max(1, parseInt(req.query.page || "1"));
  const limit = Math.max(1, parseInt(req.query.limit || "10"));
  const skip = (page - 1) * limit;

  /* ===================== AMOUNT UNIT =====================
     DB stores amounts in paise.
     If client asks amountUnit=rupee -> divide by 100.
     If client asks amountUnit=paise -> divide by 1 (no change).
  ======================================================= */
  const amountUnit = (req.query.amountUnit || "paise").toLowerCase();
  const divisorVal = amountUnit === "rupee" ? 100 : 1; // <-- FIXED

  /* ===================== 1) GENDER WISE USER COUNT ===================== */
  const genderAgg = await User.aggregate([
    { $match: { state: stateParam } },
    {
      $group: {
        _id: { $ifNull: ["$gender", "अन्य"] },
        count: { $sum: 1 },
      },
    },
  ]);

  const registrationsByGender = { महिला: 0, पुरुष: 0, अन्य: 0 };

  genderAgg.forEach((g) => {
    const gender = (g._id || "").toString().toLowerCase();
    if (gender === "female" || gender === "महिला" || gender === "f") registrationsByGender.महिला += g.count;
    else if (gender === "male" || gender === "पुरुष" || gender === "m") registrationsByGender.पुरुष += g.count;
    else registrationsByGender.अन्य += g.count;
  });

  /* ===================== 2) TOTAL USERS (ONLY COUNT) ===================== */
  const totalUsersInState = await User.countDocuments({ state: stateParam });

  /* ===================== 3) PAYMENTS BASE PIPELINE =====================
     NOTE: we only include successful payments here:
       $or: [{ status: "captured" }, { captured: true }]
  ======================================================= */
  const paymentsBasePipeline = [
    {
      $lookup: {
        from: "users",
        localField: "user",
        foreignField: "_id",
        as: "userDoc",
      },
    },
    { $unwind: "$userDoc" },

    // only payments whose user is in requested state AND payment is captured/success
    {
      $match: {
        "userDoc.state": stateParam,
        $or: [{ status: "captured" }, { captured: true }],
      },
    },

    // compute refunds safely
    { $addFields: { refundsArray: { $ifNull: ["$refunds", []] } } },
    {
      $addFields: {
        refundFromArray: {
          $reduce: {
            input: "$refundsArray",
            initialValue: 0,
            in: { $add: ["$$value", { $ifNull: ["$$this.amount", 0] }] },
          },
        },
      },
    },
    {
      $addFields: {
        refundFinal: {
          $cond: [
            { $gt: ["$amount_refunded", 0] },
            "$amount_refunded",
            "$refundFromArray",
          ],
        },
      },
    },
    {
      $addFields: {
        netAmount: {
          $subtract: [{ $ifNull: ["$amount", 0] }, { $ifNull: ["$refundFinal", 0] }],
        },
      },
    },
  ];

  /* ===================== 4) PAYMENTS COUNT ===================== */
  const paymentCountAgg = await Payment.aggregate([
    ...paymentsBasePipeline,
    { $count: "totalPayments" },
  ]);

  const totalPayments = paymentCountAgg[0]?.totalPayments || 0;
  const totalPaymentPages = Math.max(1, Math.ceil(totalPayments / limit));

  /* ===================== 5) PAYMENTS DATA (PAGINATED) ===================== */
  const payments = await Payment.aggregate([
    ...paymentsBasePipeline,
    { $sort: { createdAt: -1 } },
    { $skip: skip },
    { $limit: limit },
    {
      $project: {
        _id: 1,
        razorpayPaymentId: 1,
        status: 1,
        method: 1,
        netAmount: { $divide: ["$netAmount", divisorVal] }, // rupee/paise conversion
        currency: 1,
        createdAt: 1,
        user: {
          _id: "$userDoc._id",
          name: "$userDoc.name",
          email: "$userDoc.email",
          gender: "$userDoc.gender",
        },
      },
    },
  ]);

  /* ===================== 6) TOTAL REVENUE (ONLY SUCCESSFUL PAYMENTS) ===================== */
  const totalRevenueAgg = await Payment.aggregate([
    ...paymentsBasePipeline,
    {
      $group: {
        _id: null,
        totalNetAmount: { $sum: "$netAmount" },
      },
    },
    {
      $project: {
        _id: 0,
        totalNetAmount: { $divide: ["$totalNetAmount", divisorVal] },
      },
    },
  ]);

  const totalRevenue =
    Number(totalRevenueAgg[0]?.totalNetAmount?.toFixed(2)) || 0;

  /* ===================== FINAL RESPONSE ===================== */
  res.status(200).json({
    success: true,
    meta: {
      state: stateParam,
      page,
      limit,
      amountUnitUsed: amountUnit,
    },
    data: {
      registrationsByGender,
      users: {
        total: totalUsersInState, // ✅ ONLY TOTAL AS YOU WANTED
      },
      payments: {
        totalPayments,
        page,
        totalPages: totalPaymentPages,
        results: payments,
      },
      totalRevenue,
    },
  });
});


export const getUsersWithPaginationAndFilter = asyncHandler(async (req, res) => {
  /* -------------------- PAGINATION -------------------- */
  const page = Math.max(1, parseInt(req.query.page || "1"));
  const limit = Math.max(1, parseInt(req.query.limit || "10"));
  const skip = (page - 1) * limit;

  /* -------------------- FILTERS -------------------- */
  const { name, email } = req.query;

  const filter = {};

  if (name) {
    filter.name = { $regex: name, $options: "i" };
  }

  if (email) {
    filter.email = { $regex: email, $options: "i" };
  }

  /* -------------------- COUNTS -------------------- */
  const [
    totalUsers,
    activeUsers,
    deactivatedUsers,
    deletedUsers,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ accountStatus: "active" }),
    User.countDocuments({ accountStatus: "deactivated" }),
    User.countDocuments({ accountStatus: "deleted" }),
  ]);

  /* -------------------- FILTERED COUNT -------------------- */
  const totalFilteredUsers = await User.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(totalFilteredUsers / limit));

  /* -------------------- USERS LIST -------------------- */
  const users = await User.find(filter)
    .select("_id name email accountStatus profile_status") // ✅ profile_status added
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  /* -------------------- FINAL RESPONSE -------------------- */
  res.status(200).json({
    success: true,
    meta: {
      page,
      limit,
      totalPages,
      filtersApplied: {
        name: name || null,
        email: email || null,
      },
    },
    summary: {
      totalUsers,
      activeUsers,
      deactivatedUsers,
      deletedUsers,
    },
    data: {
      count: users.length,
      totalFilteredUsers,
      users,
    },
  });
});


export const getUsersByStateWithPagination = asyncHandler(async (req, res) => {
  /* -------------------- STATE PARAM -------------------- */
  const stateParam = req.params.state;
  if (!stateParam) {
    return res.status(400).json({
      success: false,
      message: "State param is required",
    });
  }

  /* -------------------- PAGINATION -------------------- */
  const page = Math.max(1, parseInt(req.query.page || "1"));
  const limit = Math.max(1, parseInt(req.query.limit || "10"));
  const skip = (page - 1) * limit;

  /* -------------------- FILTERS -------------------- */
  const { name, email } = req.query;

  const filter = {
    state: stateParam,
  };

  if (name) {
    filter.name = { $regex: name, $options: "i" };
  }

  if (email) {
    filter.email = { $regex: email, $options: "i" };
  }

  /* -------------------- COUNTS (STATE-WISE) -------------------- */
  const [
    totalUsersInState,
    activeUsers,
    deactivatedUsers,
    deletedUsers,
  ] = await Promise.all([
    User.countDocuments({ state: stateParam }),
    User.countDocuments({ state: stateParam, accountStatus: "active" }),
    User.countDocuments({ state: stateParam, accountStatus: "deactivated" }),
    User.countDocuments({ state: stateParam, accountStatus: "deleted" }),
  ]);

  /* -------------------- FILTERED COUNT -------------------- */
  const totalFilteredUsers = await User.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(totalFilteredUsers / limit));

  /* -------------------- USERS LIST -------------------- */
  const users = await User.find(filter)
    .select(
      "_id name email mobileNumber state accountStatus profile_status profileImage"
    )
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  /* -------------------- FINAL RESPONSE -------------------- */
  res.status(200).json({
    success: true,
    meta: {
      state: stateParam,
      page,
      limit,
      totalPages,
      filtersApplied: {
        name: name || null,
        email: email || null,
      },
    },
    summary: {
      totalUsersInState,
      activeUsers,
      deactivatedUsers,
      deletedUsers,
    },
    data: {
      count: users.length,
      totalFilteredUsers,
      users,
    },
  });
});

export const getUsersByAccountStatus = asyncHandler(async (req, res) => {
  /* -------------------- PARAM -------------------- */
  const { status } = req.params;

  const allowedStatus = ["active", "deactivated", "deleted"];
  if (!allowedStatus.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid account status",
    });
  }

  /* -------------------- PAGINATION -------------------- */
  const page = Math.max(1, parseInt(req.query.page || "1"));
  const limit = Math.max(1, parseInt(req.query.limit || "10"));
  const skip = (page - 1) * limit;

  /* -------------------- FILTERS -------------------- */
  const { name, email, mobile } = req.query;

  const filter = {
    accountStatus: status,
  };

  if (name) {
    filter.name = { $regex: name, $options: "i" };
  }

  if (email) {
    filter.email = { $regex: email, $options: "i" };
  }

  if (mobile) {
    filter.mobileNumber = { $regex: mobile, $options: "i" };
  }

  /* -------------------- COUNTS -------------------- */
  const totalUsersByStatus = await User.countDocuments({
    accountStatus: status,
  });

  const totalFilteredUsers = await User.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(totalFilteredUsers / limit));

  /* -------------------- USERS -------------------- */
  const users = await User.find(filter)
    .select(
      "_id name email mobileNumber accountStatus profile_status createdAt"
    )
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  /* -------------------- RESPONSE -------------------- */
  res.status(200).json({
    success: true,
    meta: {
      accountStatus: status,
      page,
      limit,
      totalPages,
      filtersApplied: {
        name: name || null,
        email: email || null,
        mobile: mobile || null,
      },
    },
    summary: {
      totalUsersByStatus,
      totalFilteredUsers,
    },
    data: {
      count: users.length,
      users: users.map((u) => ({
        userId: u._id,
        name: u.name,
        email: u.email,
        mobileNumber: u.mobileNumber || null,
        accountStatus: u.accountStatus,
        profile_status: u.profile_status,
        registrationDate: u.createdAt,
      })),
    },
  });
});


export const getSubscribedUsers = asyncHandler(async (req, res) => {
  /* -------------------- TODAY DATE -------------------- */
  const today = new Date();
  today.setHours(0, 0, 0, 0); // safe comparison

  /* -------------------- PAGINATION -------------------- */
  const page = Math.max(1, parseInt(req.query.page || "1"));
  const limit = Math.max(1, parseInt(req.query.limit || "10"));
  const skip = (page - 1) * limit;

  /* -------------------- FILTERS -------------------- */
  const { name, email, mobile } = req.query;

  const filter = {
    subscriptionStatus: true,
    subscriptionExpiryDate: { $gte: today }, // 🔥 NOT expired
  };

  if (name) {
    filter.name = { $regex: name, $options: "i" };
  }

  if (email) {
    filter.email = { $regex: email, $options: "i" };
  }

  if (mobile) {
    filter.mobileNumber = { $regex: mobile, $options: "i" };
  }

  /* -------------------- COUNTS -------------------- */
  const totalSubscribedUsers = await User.countDocuments({
    subscriptionStatus: true,
    subscriptionExpiryDate: { $gte: today },
  });

  const totalFilteredUsers = await User.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(totalFilteredUsers / limit));

  /* -------------------- USERS -------------------- */
  const users = await User.find(filter)
    .select(
      "_id name email mobileNumber profile_status profileImage createdAt"
    )
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  /* -------------------- RESPONSE -------------------- */
  res.status(200).json({
    success: true,
    meta: {
      page,
      limit,
      totalPages,
      filtersApplied: {
        name: name || null,
        email: email || null,
        mobile: mobile || null,
      },
    },
    summary: {
      totalSubscribedUsers,
      totalFilteredUsers,
    },
    data: {
      count: users.length,
      users: users.map((u) => ({
        userId: u._id,
        name: u.name,
        email: u.email,
        mobileNumber: u.mobileNumber || null,
        profile_status: u.profile_status,
        profileImage: u.profileImage || null,
        registrationDate: u.createdAt,
      })),
    },
  });
});