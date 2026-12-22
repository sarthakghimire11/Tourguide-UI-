const multer = require("multer");
const { CloudinaryStorageEngine } = require("../storage.engine");

const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // Cloudinary free plan per-video cap

/**
 * Thumbnail images (small) for video content. Large videos are uploaded browser → Cloudinary
 * directly with a server-signed request (see /api/uploads/sign) and never pass through Render.
 * `video` through the server is still accepted for backwards compatibility (≤100 MB, streamed).
 */
const videoUpload = (folder = "tourguide/content") =>
  multer({
    storage: new CloudinaryStorageEngine({
      folder,
      resourceType: "auto",
      allowedMimes: ["video/mp4", "video/quicktime", "video/webm", "image/jpeg", "image/png", "image/webp"],
      maxBytes: MAX_VIDEO_BYTES,
    }),
    limits: { fileSize: MAX_VIDEO_BYTES, files: 2, fields: 30, parts: 40 },
  });

module.exports = { videoUpload, MAX_VIDEO_BYTES };
