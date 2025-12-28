// controllers/stateStatsController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import Payment from "../models/paymentModel.js";
import User from "../models/userModel.js";
import mongoose from "mongoose";

/**
 * GET /api/admin/state-counts
 * Returns total user counts for selected states.
 */
export const getStateUserCounts = asyncHandler(async (req, res) => {
  const regexUP = new RegExp("(uttar\\s*pradesh|उत्तर\\s*प्रदेश)", "i");
  const regexMP = new RegExp("(madhya\\s*pradesh|मध्य\\s*प्रदेश)", "i");
  const regexCG = new RegExp("(chhattisgarh|छत्तीसगढ़|छत्तीसगढ़)", "i");

  const [countUP, countMP, countCG] = await Promise.all([
    User.countDocuments({ state: { $regex: regexUP } }),
    User.countDocuments({ state: { $regex: regexMP } }),
    User.countDocuments({ state: { $regex: regexCG } }),
  ]);

  const total = countUP + countMP + countCG;

  return res.status(200).json({
    data: [
      {
        key: "uttar_pradesh",
        stateLabel: "उत्तर प्रदेश",
        count: countUP,
      },
      {
        key: "madhya_pradesh",
        stateLabel: "मध्य प्रदेश",
        count: countMP,
      },
      {
        key: "chhattisgarh",
        stateLabel: "छत्तीसगढ़",
        count: countCG,
      },
    ],
    meta: {
      total,
    },
  });
});

/**
 * GET /api/admin/subscriptions/last-7-days
 * Returns last 7 days (including today) subscription counts split by gender.
 *
 * Strategy:
 *  - Aggregate payments (isSubscriptionPurchase: true) in the 7-day window, group by YYYY-MM-DD (Asia/Kolkata)
 *  - Collect counted user IDs from payments to avoid double-counting
 *  - Query Users with subscriptionStartDate in window but not counted via payments (handles missing payment records)
 *  - Merge both sources and return ordered array oldest -> newest
 */
export const getSubscriptionGenderLast7Days = asyncHandler(async (req, res) => {
  // compute start (00:00 of 6 days ago) and end (23:59:59 today) in server local time
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date(end);
  start.setDate(end.getDate() - 6);
  start.setHours(0, 0, 0, 0);

  // aggregation pipeline on payments
  const pipeline = [
    {
      $match: {
        isSubscriptionPurchase: true,
        createdAt: { $gte: start, $lte: end },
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
    { $unwind: { path: "$userDoc", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        dateStr: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" },
        },
        genderLower: {
          $toLower: { $ifNull: ["$userDoc.gender", "unknown"] },
        },
        userId: "$userDoc._id",
      },
    },
    {
      $group: {
        _id: { date: "$dateStr", gender: "$genderLower" },
        count: { $sum: 1 },
        userIds: { $addToSet: "$userId" },
      },
    },
    {
      $group: {
        _id: "$_id.date",
        genders: { $push: { gender: "$_id.gender", count: "$count" } },
        usersArrays: { $push: "$userIds" },
        total: { $sum: "$count" },
      },
    },
    {
      $project: {
        genders: 1,
        total: 1,
        users: {
          $reduce: {
            input: "$usersArrays",
            initialValue: [],
            in: { $setUnion: ["$$value", "$$this"] },
          },
        },
      },
    },
    { $sort: { _id: 1 } },
  ];

  const aggResult = await Payment.aggregate(pipeline).exec();

  // classify gender variants into male/female/unknown
  const classify = (g) => {
    if (!g) return "unknown";
    const s = String(g).trim().toLowerCase();

    // english + hindi + common short forms
    if (["male", "m", "पुरुष", "पुरूष"].includes(s)) return "male";
    if (["female", "f", "महिला", "स्त्री"].includes(s)) return "female";
    return "unknown";
  };

  // build countsMap from payments aggregation
  const countsMap = {}; // date -> { male, female, unknown }
  const countedUserIds = new Set();

  for (const row of aggResult) {
    const date = row._id; // YYYY-MM-DD
    countsMap[date] = { male: 0, female: 0, unknown: 0 };

    for (const gg of row.genders || []) {
      const cls = classify(gg.gender);
      countsMap[date][cls] = (countsMap[date][cls] || 0) + gg.count;
    }

    for (const uid of row.users || []) {
      if (uid) countedUserIds.add(String(uid));
    }
  }

  // find users with subscriptionStartDate in window but not counted via payments
  const notCountedQuery = {
    subscriptionStatus: true,
    subscriptionStartDate: { $gte: start, $lte: end },
  };
  if (countedUserIds.size > 0) {
    notCountedQuery._id = { $nin: Array.from(countedUserIds).map((id) => mongoose.Types.ObjectId(id)) };
  }

  const missedUsers = await User.find(notCountedQuery)
    .select("_id gender subscriptionStartDate createdAt")
    .lean();

  for (const u of missedUsers) {
    const dt = u.subscriptionStartDate ? new Date(u.subscriptionStartDate) : new Date(u.createdAt || Date.now());
    const ymd = dt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD (IST)
    if (!countsMap[ymd]) countsMap[ymd] = { male: 0, female: 0, unknown: 0 };
    const cls = classify(u.gender);
    countsMap[ymd][cls] = (countsMap[ymd][cls] || 0) + 1;
  }

  // build final ordered array last 7 days (oldest -> newest)
  const data = [];
  const ref = new Date(end);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(ref);
    d.setDate(ref.getDate() - i);
    const ymd = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const day = d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });
    const c = countsMap[ymd] || { male: 0, female: 0, unknown: 0 };
    data.push({ date: ymd, day, male: c.male, female: c.female, unknown: c.unknown });
  }

  const total = data.reduce((s, r) => s + r.male + r.female + r.unknown, 0);

  return res.status(200).json({ data, meta: { total } });
});

export const getPaymentsWithUserDetails = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    name,
    email,
    mobileNumber,
    status,
    fromDate,
    toDate,
    sortBy = "createdAt",
    order = "desc",
    razorpayPaymentId,
    razorpayOrderId,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  let lim = Math.max(1, parseInt(limit, 10) || 10);
  if (lim > 100) lim = 100;

  // convert paise → rupees helper
  const p2r = (v) => {
    if (v === undefined || v === null) return 0;
    const n = Number(v);
    if (Number.isNaN(n)) return 0;
    return Number((n / 100).toFixed(2));
  };

  const match = {};

  // allow filtering by top-level status
  if (status) match.status = status;

  // support search by razorpay ids (either top-level fields or nested raw fields)
  if (razorpayPaymentId) {
    match.$or = match.$or || [];
    match.$or.push({ razorpayPaymentId: razorpayPaymentId });
    match.$or.push({ "raw.rzpPayment.id": razorpayPaymentId });
  }
  if (razorpayOrderId) {
    match.$or = match.$or || [];
    match.$or.push({ razorpayOrderId: razorpayOrderId });
    match.$or.push({ "raw.order.id": razorpayOrderId });
    match.$or.push({ "raw.rzpPayment.order_id": razorpayOrderId });
  }

  // date range
  if (fromDate || toDate) {
    match.createdAt = {};
    if (fromDate) {
      const d = new Date(fromDate);
      d.setHours(0, 0, 0, 0);
      match.createdAt.$gte = d;
    }
    if (toDate) {
      const d = new Date(toDate);
      d.setHours(23, 59, 59, 999);
      match.createdAt.$lte = d;
    }
  }

  // Filter by User fields (name/email/mobile)
  if (name || email || mobileNumber) {
    const uq = {};
    if (name) uq.name = { $regex: new RegExp(name, "i") };
    if (email) uq.email = { $regex: new RegExp(email, "i") };
    if (mobileNumber) uq.mobileNumber = { $regex: new RegExp(mobileNumber) };

    const matchedUsers = await User.find(uq).select("_id").lean();
    const ids = matchedUsers.map((u) => u._id);

    if (ids.length === 0) {
      return res.status(200).json({
        data: [],
        meta: { total: 0, page: pageNum, limit: lim, totalPages: 0 },
      });
    }

    // if $or already present, combine safely
    if (match.$or) {
      match.$and = match.$and || [];
      match.$and.push({ user: { $in: ids } });
    } else {
      match.user = { $in: ids };
    }
  }

  const total = await Payment.countDocuments(match);
  const sortOrder = order === "asc" ? 1 : -1;
  const sort = { [sortBy]: sortOrder };

  const payments = await Payment.find(match)
    .populate({
      path: "user",
      select: "name email mobileNumber state city role",
    })
    .sort(sort)
    .skip((pageNum - 1) * lim)
    .limit(lim)
    .lean();

  // Convert paise → rupees and expose Razorpay-friendly fields
  const formatted = payments.map((p) => {
    const final = { ...p };

    // main fields (paise -> rupees)
    final.amount = p2r(p.amount);
    final.amount_raw = p.amount ?? null; // keep raw paise if needed
    final.amount_refunded = p2r(p.amount_refunded);
    final.fee = p2r(p.fee);
    final.tax = p2r(p.tax);

    // refunds
    if (Array.isArray(p.refunds)) {
      final.refunds = p.refunds.map((r) => ({
        ...r,
        amount: p2r(r.amount),
        amount_raw: r.amount ?? null,
      }));
    }

    // raw.order conversions (if present)
    if (final.raw?.order) {
      try {
        final.raw.order = { ...final.raw.order };
        if (final.raw.order.amount !== undefined) final.raw.order.amount = p2r(final.raw.order.amount);
        if (final.raw.order.amount_paid !== undefined) final.raw.order.amount_paid = p2r(final.raw.order.amount_paid);
        if (final.raw.order.amount_due !== undefined) final.raw.order.amount_due = p2r(final.raw.order.amount_due);
      } catch (e) { /* ignore */ }
    }

    // raw.rzpPayment conversions and expose common fields
    if (final.raw?.rzpPayment) {
      final.raw.rzpPayment = { ...final.raw.rzpPayment };
      if (final.raw.rzpPayment.amount !== undefined) final.raw.rzpPayment.amount = p2r(final.raw.rzpPayment.amount);
      if (final.raw.rzpPayment.amount_refunded !== undefined) final.raw.rzpPayment.amount_refunded = p2r(final.raw.rzpPayment.amount_refunded);
      if (final.raw.rzpPayment.fee !== undefined) final.raw.rzpPayment.fee = p2r(final.raw.rzpPayment.fee);
      if (final.raw.rzpPayment.tax !== undefined) final.raw.rzpPayment.tax = p2r(final.raw.rzpPayment.tax);
    }

    // Expose Razorpay IDs & fields in top-level for easy search/display
    final.razorpayPaymentId = p.razorpayPaymentId ?? (p.raw?.rzpPayment?.id ?? null);
    final.razorpayOrderId = p.razorpayOrderId ?? (p.raw?.order?.id ?? p.raw?.rzpPayment?.order_id ?? null);
    final.razorpaySignature = p.razorpaySignature ?? (p.raw?.rzpPayment?.signature ?? null);

    // method / wallet / captured / createdAtRzp
    final.method = p.method ?? p.raw?.rzpPayment?.method ?? p.raw?.rzpPayment?.wallet ?? p.wallet ?? null;
    final.captured = Boolean(p.captured ?? p.raw?.rzpPayment?.captured ?? false);
    final.createdAtRzp = p.createdAtRzp ?? (p.raw?.rzpPayment?.created_at ?? p.raw?.order?.created_at ?? null);

    // friendly status (raw status + fallback)
    final.status = p.status ?? p.raw?.rzpPayment?.status ?? (final.captured ? "captured" : "order_created");

    return final;
  });

  return res.status(200).json({
    data: formatted,
    meta: {
      total,
      page: pageNum,
      limit: lim,
      totalPages: Math.ceil(total / lim),
    },
  });
});







