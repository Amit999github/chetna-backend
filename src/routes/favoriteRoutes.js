import express from "express";
import protect from "../middlewares/authMiddleware.js";
import {
  addFavorite,
  removeFavorite,
  getFavorites,
} from "../controllers/favoriteController.js";

const router = express.Router();

/* ================================
   ⭐ FAVORITE ROUTES (SEPARATE)
================================ */
router.post("/add", protect, addFavorite);
router.post("/remove", protect, removeFavorite);
router.get("/list", protect, getFavorites);

export default router;
