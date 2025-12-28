import express from "express";
import multer from "multer";
import protect from "../middlewares/authMiddleware.js";
import { storage } from "../utils/cloudinary.js";
import {
  deleteDocument,
  getMyDocuments,
  uploadDocument,
} from "../controllers/userDocumentController.js";
const upload = multer({ storage });
const router = express.Router();

router.post("/new", protect, upload.single("document"), uploadDocument);

router.get("/all", protect, getMyDocuments);

router.delete("/:id", protect, deleteDocument);

export default router;
