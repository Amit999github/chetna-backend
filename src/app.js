import express from "express";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import userRoutes from "./routes/userRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import favoriteRoutes from "./routes/favoriteRoutes.js";
import errorHandler from "./middlewares/errorMiddleware.js";
import profileRoutes from "./routes/profileRoutes.js";
import advertiseRoutes from "./routes/advertiseRoutes.js";
import interestRoutes from "./routes/interestRoute.js";
import panjiyanRoutes from "./routes/panjiyanRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import revenueRoutes from "./routes/revenueRoutes.js";
import galleryRoutes from "./routes/galleryRoutes.js";
import assetRoute from "./routes/assetRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import Marquee from "./routes/marqueeRoutes.js";
import templateRoutes from "./routes/templateRoutes.js";
import adminDashboardRoutes from "./routes/adminDashboardRoutes.js";
import adminUsersRoute from "./routes/adminUsersRoute.js";
import photoRoutes from "./routes/photoRoutes.js";
import userDocumentRoute from "./routes/userDocumentRoute.js";

dotenv.config();
const app = express();

// Core middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(helmet());
app.use(morgan("dev"));

// CORS
const allowedOrigin = process.env.FRONTEND_URL || "http://localhost:5173";
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ ok: true, env: process.env.NODE_ENV || "development" });
});

// Routes
app.use("/api/users", userRoutes);
app.use("/api/documents", userDocumentRoute);
app.use("/api/payment", paymentRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/profiles", profileRoutes);
app.use("/api/advertises", advertiseRoutes);
app.use("/api/interests", interestRoutes);
app.use("/api/panjiyans", panjiyanRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin/revenue", revenueRoutes);
app.use("/api/admin/galleries", galleryRoutes);
app.use("/api/admin/assets", assetRoute);
app.use("/api/admin/subscription", subscriptionRoutes);
app.use("/api/admin/marquee", Marquee);
app.use("/api", templateRoutes);
app.use("/api/admin", adminDashboardRoutes);
app.use("/api/admin/control", adminUsersRoute);
app.use("/api/photos", photoRoutes);


// Global error handler
app.use(errorHandler);

export default app;
