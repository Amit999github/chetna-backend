import express from "express";
import multer from "multer";
import { storage } from "../utils/cloudinary.js";

import protect from "../middlewares/authMiddleware.js";
import isAdmin from "../middlewares/adminOnly.js";

import {
  createPhoto,
  getAllPhotos,
  getPhotoById,
  updatePhoto,
  deletePhoto,
} from "../controllers/photoController.js";

const router = express.Router();
const upload = multer({ storage });

router.get("/", getAllPhotos);
router.use(protect);
router.use(isAdmin);

router.post("/", upload.single("profileImage"), createPhoto);
router.get("/:id", getPhotoById);
router.put("/:id", upload.single("profileImage"), updatePhoto);
router.delete("/:id", deletePhoto);

export default router;
