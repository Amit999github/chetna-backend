// routes/adminDashboardRoutes.js
import express from "express";
import { getStateDashboard ,getUsersByStateAndGender,getSubscribedUsers,getUsersByAccountStatus,getUsersByStateWithPagination,getUsersWithPaginationAndFilter} from "../controllers/adminDashboardController.js";
import  protect  from "../middlewares/authMiddleware.js";
import adminOnly from "../middlewares/adminOnly.js";

const router = express.Router();

// GET dashboard
router.get("/state-dashboard", getStateDashboard);
router.get("/state/:state", protect, adminOnly, getUsersByStateAndGender);
router.get("/users",  protect, adminOnly, getUsersWithPaginationAndFilter);
router.get(
  "/users/state/:state",
  protect, adminOnly,
  getUsersByStateWithPagination
);
router.get(
  "/users/status/:status",
  protect,
  adminOnly,
  getUsersByAccountStatus
);

router.get(
  "/users/subscribed",
  protect,
  adminOnly,
  getSubscribedUsers
);

export default router;
