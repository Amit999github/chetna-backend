import express from "express";
import multer from "multer";
import protect from "../middlewares/authMiddleware.js";
import { storage } from "../utils/cloudinary.js";
import {
  getPanjiyanRecords,
  newPanjiyan,
  panjiyan,
} from "../controllers/panjiyanController.js";
const upload = multer({ storage });

const router = express.Router();

router.post(
  "/new-panjiyan",
  protect,
  upload.single("profileImage"),
  newPanjiyan
);

router.get("/:_id", protect, panjiyan);

router.get("/admin/panjiyan", getPanjiyanRecords);

export default router;
