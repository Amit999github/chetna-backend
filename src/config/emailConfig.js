import dotenv from "dotenv";
dotenv.config();
import nodemailer from "nodemailer";

// Example: Gmail transport using app password.
// For production, prefer a dedicated SMTP provider.
export const transporter = nodemailer.createTransport({
  // service: "gmail",
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});
