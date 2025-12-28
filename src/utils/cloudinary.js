// utils/cloudinary.js
import dotenv from "dotenv";
dotenv.config();
import { v2 as cloudinary } from "cloudinary";
import { CloudinaryStorage } from "multer-storage-cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// multer-storage-cloudinary setup (you already had similar)
const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    const isVideo = file.mimetype.startsWith("video");

    return {
      folder: "ManSharp_DEV",
      resource_type: isVideo ? "video" : "image", // 🔥 auto switches
      allowed_formats: isVideo
        ? ["mp4", "mov", "webm"]
        : ["jpg", "jpeg", "png", "webp"],
    };
  },
});

// Helper: extract public id from full URL or return input if already public id
export const getPublicIdFromUrl = (urlOrId) => {
  if (!urlOrId) return null;
  // if it's already a simple public_id (no slash), return it
  if (!urlOrId.includes("/")) return urlOrId;

  try {
    // Cloudinary url: https://res.cloudinary.com/<cloud>/image/upload/v12345/folder/name.ext
    const parts = urlOrId.split("/");
    const uploadIndex = parts.findIndex((p) => p === "upload");
    if (uploadIndex === -1) return null;
    const publicParts = parts.slice(uploadIndex + 1); // e.g. ['v12345','folder','name.ext'] or ['folder','name.ext']
    if (publicParts[0] && /^v\d+/.test(publicParts[0])) publicParts.shift();
    const last = publicParts.join("/"); // folder/name.ext
    return last.replace(/\.[^/.]+$/, ""); // remove extension
  } catch (err) {
    return null;
  }
};

export const deleteFromCloudinary = async (publicIdOrUrl , type = "image") => {
  const publicId = getPublicIdFromUrl(publicIdOrUrl);
  if (!publicId) return null;
  try {
    const res = await cloudinary.uploader.destroy(publicId, {
      resource_type: type,
    });
    return res;
  } catch (err) {
    // rethrow so caller can decide, but we return null here to be safe
    throw err;
  }
};

export { cloudinary, storage };
export default cloudinary;
