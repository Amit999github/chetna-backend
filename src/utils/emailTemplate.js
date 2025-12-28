import nodemailer from "nodemailer";
import { transporter } from "../config/emailConfig.js";
import ApiError from "../utils/ApiError.js";

export const sendPasswordResetLink = async (email, resetLink) => {
  try {
    const htmlTemplate = `
      <div style="font-family: Arial, sans-serif; background:#f5f5f5; padding:20px;">
        <div style="max-width:600px; margin:auto; background:white; border-radius:10px; padding:25px; box-shadow:0 0 10px rgba(0,0,0,0.1);">

          <h2 style="color:#333; text-align:center;">🔐 पासवर्ड रीसेट अनुरोध</h2>

          <p style="font-size:16px; color:#444;">
            नमस्ते,<br><br>
            आपने पासवर्ड बदलने का अनुरोध किया है।  
            अपना पासवर्ड रीसेट करने के लिए नीचे दिए गए बटन पर क्लिक करें:
          </p>

          <div style="text-align:center; margin:25px 0;">
            <a href="${resetLink}"
               style="background:#007bff; color:white; padding:12px 25px; text-decoration:none; font-size:16px; border-radius:6px; display:inline-block;">
              🔄 पासवर्ड रीसेट करें
            </a>
          </div>

          <p style="font-size:15px; color:#555;">
            ⚠️ यह लिंक केवल <b>15 मिनट</b> तक ही मान्य है।  
            यदि आपने यह अनुरोध नहीं किया है, तो इस ईमेल को अनदेखा करें—आपका खाता सुरक्षित है।
          </p>

          <hr style="margin:30px 0;">

          <p style="text-align:center; font-size:13px; color:#777;">
            📌 <b>Built by Mansharp</b><br>
            आपकी सुरक्षा हमारी प्राथमिकता है।
          </p>

        </div>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "पासवर्ड रीसेट लिंक",
      html: htmlTemplate,
    });

  } catch (error) {
    throw new ApiError(500, "Failed to send password reset email");
  }
};

export const sendPaymentSuccessEmail = async (email, name, amount) => {
  const html = `
    <div style="font-family:Arial;padding:20px;background:#f7f7f7">
      <div style="max-width:600px;margin:auto;background:#fff;padding:25px;border-radius:10px">

        <h2 style="text-align:center;color:#28a745">🎉 Payment Successful!</h2>

        <p>Hello <b>${name}</b>,</p>
        <p>Thank you for your payment. Your profile has been successfully activated.</p>

        <h3>Payment Details:</h3>
        <ul>
          <li><b>Amount:</b> ₹${amount}</li>
          <li><b>Subscription:</b> Active for 1 Year</li>
        </ul>

        <p>If you need help, contact our support:</p>
        <p><b>📞 Customer Care: +91 9876543210</b></p>
        <p><b>✉️ Email: support@mansharp.com</b></p>

        <br>
        <p style="text-align:center;color:#777">Thank you for choosing Mansharp Matrimony ❤️</p>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject: "Payment Successful - Subscription Activated",
    html,
  });
};

export const sendOtpEmail = async (email, otp, expiresMinutes = 10) => {
  try {
    const brandName = "Chetna Sangathan";
    const brandColor = "#0b69ff";
    const brandSecondary = "#0f1724";

    const supportEmail = process.env.SUPPORT_EMAIL || process.env.EMAIL_USER;

    const html = `
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <style>
          body { margin:0; padding:0; font-family: Inter, "Segoe UI", Roboto, Arial, sans-serif; background:#f4f6f8; color:#111827; }
          .wrapper { width:100%; padding:24px 16px; box-sizing:border-box; }
          .card { max-width:680px; margin:0 auto; background:white; border-radius:12px; overflow:hidden; box-shadow:0 6px 20px rgba(16,24,40,0.08); }
          .header { padding:28px 28px 6px 28px; display:flex; align-items:center; gap:16px; 
            background:linear-gradient(90deg, ${brandColor} 0%, ${brandSecondary} 100%); color:white; }
          .brand-title { font-size:20px; font-weight:700; letter-spacing:0.2px; }
          .body { padding:36px 28px; }
          .otp-box { background:linear-gradient(180deg, #ffffff, #f8fafc); border:1px solid #eef2ff; padding:18px 26px; border-radius:12px; text-align:center; min-width:220px; }
          .otp { font-size:36px; font-weight:800; letter-spacing:4px; color:${brandColor}; margin:6px 0; }
          .muted { color:#6b7280; font-size:13px; margin-top:18px; line-height:1.5; }
        </style>
      </head>

      <body>
        <div class="wrapper">
          <div class="card">

            <div class="header">
              <div class="brand-title">${brandName}</div>
              <div style="font-size:12px; opacity:0.95">सुरक्षित लॉगिन • OTP सत्यापन</div>
            </div>

            <div class="body">
              <div style="font-size:15px; margin-bottom:10px; color:#374151">
                नमस्ते,
              </div>

              <div style="font-size:16px; color:#111827; margin-bottom:16px; line-height:1.5;">
                आपके <b>${brandName}</b> खाते में लॉगिन करने के लिए नीचे दिया गया OTP दर्ज करें।
                यह OTP गोपनीय है — इसे किसी के साथ साझा न करें।
              </div>

              <div class="otp-box">
                <div style="font-size:12px;color:#6b7280;font-weight:600">आपका OTP</div>
                <div class="otp">${otp}</div>
                <div style="font-size:13px;color:#6b7280">यह ${expiresMinutes} मिनट में समाप्त हो जाएगा</div>
              </div>

              <div class="muted">
                यदि आपने यह अनुरोध नहीं किया है, तो आप इस ईमेल को अनदेखा कर सकते हैं।
                संभव है किसी ने गलती से आपका ईमेल दर्ज कर दिया हो।
              </div>

            </div>

          </div>
        </div>
      </body>
      </html>
    `;

    // Plain-text fallback (Hindi)
    const text = `
आपका ${brandName} OTP है: ${otp}
यह ${expiresMinutes} मिनट में समाप्त हो जाएगा।
इसे किसी के साथ साझा न करें।
    `;

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: `${brandName} — आपका OTP`,
      text,
      html,
    });

  } catch (error) {
    console.error("sendOtpEmail error:", error);
    throw new ApiError(500, "OTP भेजने में त्रुटि हुई");
  }
};
