import express from "express";
import multer from "multer";
import {
  registerUser,
  loginUser,
  logoutUser,
  getMe,
  refreshAccessToken,
  sendPasswordLink,
  varifyPasswordResetToken,
  updatePassword,
  addFavorite,
  removeFavorite,
  sendLoginOtp,
  verifyLoginOtp,
  deactivateAccount,
  blockUser,
  allBlockedUser,
  unblockUser,
} from "../controllers/userController.js";
import protect from "../middlewares/authMiddleware.js";
import { storage } from "../utils/cloudinary.js";
const upload = multer({ storage });
const router = express.Router();

router.post("/register", upload.single("profileImage"), registerUser);
router.post("/login", loginUser);
router.post("/logout", logoutUser);
router.post("/deactivate/account", protect, deactivateAccount);
router.patch("/usertoblock", protect, blockUser);
router.patch("/usertounblock", protect, unblockUser);
router.get("/blockeduser", protect, allBlockedUser);
router.get("/me", protect, getMe);
router.get("/refresh-token", refreshAccessToken);
router.post("/send-passwordLink", sendPasswordLink);
router.get("/verify/:id/:token", varifyPasswordResetToken);
router.post("/updatepassword/:id/:token", updatePassword);
router.patch("/favorite/add/:targetId", protect, addFavorite);
router.patch("/favorite/remove/:targetId", protect, removeFavorite);
router.post("/send-otp", sendLoginOtp);
router.post("/verify-otp", verifyLoginOtp);

export default router;
