import express from "express";
import multer from "multer";

import protect from "../middlewares/authMiddleware.js";
import { storage } from "../utils/cloudinary.js";
import { 
  createAdvertise,
  getAllAdvertise,
  getAdvertiseByType
} from "../controllers/advertiseController.js";

import { adminOnly } from "../middlewares/adminOnly.js";

const router = express.Router();
const upload = multer({ storage });

/* -------------------------
   🔥 Create/Update Advertise (ADMIN ONLY)
-------------------------- */
router.post(
  "/create",
  protect,
  adminOnly,
  upload.single("advertiseImage"),
  createAdvertise
);

/* -------------------------
   🔥 Get All Advertise (PUBLIC)
-------------------------- */
router.get("/", getAllAdvertise);

/* -------------------------
   🔥 Get Advertise By Type (PUBLIC)
   Example: /api/advertise/main
-------------------------- */
router.get("/:type", getAdvertiseByType);

export default router;
