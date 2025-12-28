import express from "express";
import multer from "multer";
import protect from "../middlewares/authMiddleware.js";
import { storage } from "../utils/cloudinary.js";
import {
  addAssets,
  allAssets,
  removeAssets,
} from "../controllers/assetController.js";
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });
const router = express.Router();

router.post("/add-assets", upload.single("assetImage"), protect, addAssets);

router.get("/", allAssets);
router.delete("/:id/remove", protect, removeAssets);
export default router;
