import express from "express";
import multer from "multer";
import protect from "../middlewares/authMiddleware.js";
import { storage } from "../utils/cloudinary.js";
import {
  addGallery,
  allGallery,
  removeGallery,
} from "../controllers/galleryController.js";
const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB for videos
  },
});
const router = express.Router();

router.post("/add-gallery", upload.single("galleryImage"), protect, addGallery);

router.get("/all-gallery", allGallery);
router.delete("/gallery/:id/remove", protect, removeGallery);
export default router;
