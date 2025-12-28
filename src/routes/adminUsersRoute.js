import express from "express";
import { getAdminUsers,approveUser,blockUser,getUserFullDataById } from "../controllers/adminUsersController.js";
import adminOnly from "../middlewares/adminOnly.js";
import  protect  from "../middlewares/authMiddleware.js";
const router = express.Router();

// GET /api/admin/users
router.get("/users",protect,adminOnly, getAdminUsers);
// approve / block (used by your frontend)
router.patch("/users/:id/approve",protect, adminOnly, approveUser);
router.patch("/users/:id/block",protect, adminOnly, blockUser);
router.get("/users/:id/full",protect,adminOnly,getUserFullDataById);


export default router;
