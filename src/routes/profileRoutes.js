import express from "express";
import multer from "multer";
import protect from "../middlewares/authMiddleware.js";
import {
  getProfiles,
  getRecommendations,
  getFavorites,
  uploadBioData,
  updateProfile,
  bioData,
} from "../controllers/profileController.js";
import { storage } from "../utils/cloudinary.js";
const upload = multer({ storage });

const router = express.Router();

router.get("/", protect, getProfiles);
router.get("/recommendations", protect, getRecommendations);
router.get("/favorites", protect, getFavorites);
router.post("/bio-data", protect, uploadBioData);
router.get("/biodata/:id", protect, bioData);
router.patch(
  "/update/profile",
  protect,
  upload.single("profileImage"),
  updateProfile
);

export default router;
