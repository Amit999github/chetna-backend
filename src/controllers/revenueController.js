// controllers/revenueController.js
import asyncHandler from "../middlewares/asyncHandler.js";
import Payment from "../models/paymentModel.js"; // adjust path if needed

// Helper: pad
const pad = (n) => (n < 10 ? `0${n}` : `${n}`);

// Helper: build IST date string from y,m,d -> Date object with +05:30 offset
const makeISTDate = (yyyy, mm, dd, endOfDay = false) => {
  // mm and dd expected as numbers (1-based month)
  const hh = endOfDay ? "23:59:59.999" : "00:00:00.000";
  // form ISO with +05:30 offset to force IST interpretation
  return new Date(`${yyyy}-${pad(mm)}-${pad(dd)}T${hh}+05:30`);
};

// Helper: get start/end date (Date objects) for presets relative to Asia/Kolkata
const computeRangeFromPreset = (preset) => {
  // now in IST (as local fields)
  const nowIST = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const Y = nowIST.getFullYear();
  const M = nowIST.getMonth() + 1; // 1-12
  const D = nowIST.getDate();

  if (!preset || preset === "all") return { start: null, end: null };

  switch (preset) {
    case "today":
      return { start: makeISTDate(Y, M, D, false), end: makeISTDate(Y, M, D, true) };
    case "yesterday": {
      // compute yesterday in IST
      const yesterdayDate = new Date(new Date(nowIST).setDate(D - 1));
      const yY = yesterdayDate.getFullYear();
      const yM = yesterdayDate.getMonth() + 1;
      const yD = yesterdayDate.getDate();
      return { start: makeISTDate(yY, yM, yD, false), end: makeISTDate(yY, yM, yD, true) };
    }
    case "this_month":
      return { start: makeISTDate(Y, M, 1, false), end: makeISTDate(Y, M, new Date(Y, M, 0).getDate(), true) };
    case "last_month": {
      const lastMonth = M - 1 <= 0 ? 12 : M - 1;
      const yearForLast = M - 1 <= 0 ? Y - 1 : Y;
      return {
        start: makeISTDate(yearForLast, lastMonth, 1, false),
        end: makeISTDate(yearForLast, lastMonth, new Date(yearForLast, lastMonth, 0).getDate(), true),
      };
    }
    case "this_year":
      return { start: makeISTDate(Y, 1, 1, false), end: makeISTDate(Y, 12, 31, true) };
    default:
      return { start: null, end: null };
  }
};

/**
 * GET /api/admin/revenue
 * Query params:
 *   - groupBy: 'month' | 'day' | 'year'  (default: month)
 *   - preset: 'today'|'yesterday'|'this_month'|'last_month'|'this_year'|'all'  (optional)
 *   - from: 'YYYY-MM-DD' (ISO date string in any TZ; will be interpreted as start of day in IST if provided)
 *   - to: 'YYYY-MM-DD'   (end of day in IST)
 *   - status: comma separated list (default 'captured') e.g. status=captured,refunded
 *
 * Response:
 * {
 *   data: [ { period: '2025-11', gross: 12345.00, refunds: 100.0, fees: 20.0, tax: 0.0, net: 12225.0, count: 10 }, ... ],
 *   meta: { totalGross, totalRefunds, totalFees, totalTax, totalNet, currency: 'INR' }
 * }
 */
export const getRevenueStats = asyncHandler(async (req, res) => {
  const { groupBy = "month", preset, from, to, status } = req.query;

  // Determine date range
  let start = null;
  let end = null;

  // 1) If from/to provided, use them (interpret as IST start/end of those days)
  if (from) {
    // expect YYYY-MM-DD
    const [fy, fm, fd] = from.split("-").map(Number);
    if (!fy || !fm || !fd) {
      return res.status(400).json({ message: "Invalid 'from' date. Use YYYY-MM-DD." });
    }
    start = makeISTDate(fy, fm, fd, false);
  }
  if (to) {
    const [ty, tm, td] = to.split("-").map(Number);
    if (!ty || !tm || !td) {
      return res.status(400).json({ message: "Invalid 'to' date. Use YYYY-MM-DD." });
    }
    end = makeISTDate(ty, tm, td, true);
  }

  // 2) If preset given and no explicit from/to, compute
  if ((!start || !end) && preset) {
    const r = computeRangeFromPreset(preset);
    if (r.start && !start) start = r.start;
    if (r.end && !end) end = r.end;
  }

  // 3) Build match stage: use createdAt between start and end if provided
  const match = {};

  if (start && end) match.createdAt = { $gte: start, $lte: end };
  else if (start && !end) match.createdAt = { $gte: start };
  else if (!start && end) match.createdAt = { $lte: end };
  // else no date filter (all time)

  // status filter - default to captured
  const statuses = status ? status.split(",").map((s) => s.trim()) : ["captured"];
  if (statuses.length) match.status = { $in: statuses };

  // Build date format for grouping, use IST timezone
  let dateFormat = "%Y-%m";
  if (groupBy === "day") dateFormat = "%Y-%m-%d";
  if (groupBy === "year") dateFormat = "%Y";

  // Aggregation:
  // - gross = sum(amount)
  // - refunds = sum(amount_refunded)
  // - fees = sum(fee)
  // - tax = sum(tax)
  // - net = gross - refunds - fees - tax
  // Note: amounts stored in paise -> convert to rupees by dividing by 100 in $project
  const pipeline = [
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: { format: dateFormat, date: "$createdAt", timezone: "Asia/Kolkata" },
        },
        grossAmount: { $sum: { $ifNull: ["$amount", 0] } }, // paise
        refunds: { $sum: { $ifNull: ["$amount_refunded", 0] } },
        fees: { $sum: { $ifNull: ["$fee", 0] } },
        tax: { $sum: { $ifNull: ["$tax", 0] } },
        count: { $sum: 1 },
      },
    },
    {
      $project: {
        period: "$_id",
        gross: { $divide: ["$grossAmount", 100] },
        refunds: { $divide: ["$refunds", 100] },
        fees: { $divide: ["$fees", 100] },
        tax: { $divide: ["$tax", 100] },
        net: {
          $divide: [
            {
              $subtract: ["$grossAmount", { $add: ["$refunds", "$fees", "$tax"] }],
            },
            100,
          ],
        },
        count: 1,
        _id: 0,
      },
    },
    { $sort: { period: 1 } },
  ];

  const results = await Payment.aggregate(pipeline);

  // compute totals across returned buckets
  const totals = results.reduce(
    (acc, cur) => {
      acc.totalGross += cur.gross;
      acc.totalRefunds += cur.refunds;
      acc.totalFees += cur.fees;
      acc.totalTax += cur.tax;
      acc.totalNet += cur.net;
      acc.totalCount += cur.count;
      return acc;
    },
    { totalGross: 0, totalRefunds: 0, totalFees: 0, totalTax: 0, totalNet: 0, totalCount: 0 }
  );

  return res.status(200).json({
    data: results,
    meta: {
      currency: "INR",
      unit: "rupees",
      totals,
      filter: { groupBy, preset: preset || null, from: from || null, to: to || null, statuses },
    },
  });
});
