/**
 * Server-authorised, browser → Cloudinary direct uploads for LARGE files (videos), so they
 * never stream through the Render instance (512 MB RAM, bandwidth-metered).
 *
 *   POST /api/uploads/sign  { purpose: "content-video" }   (admin only)
 */
const express = require("express");
const { cloudinary } = require("../../config/cloudinary");
const { protect, authorize } = require("../../core/middleware/auth");
const { AppError } = require("../../core/errors/AppError");
const { MAX_VIDEO_BYTES } = require("./uploads/videos");

const router = express.Router();

const PURPOSES = {
  "content-video": {
    roles: ["admin"],
    folder: "tourguide/content",
    resourceType: "video",
    allowed_formats: "mp4,mov,webm",
    maxBytes: MAX_VIDEO_BYTES,
  },
};

router.post("/sign", protect, (req, res, next) => {
  try {
    const p = PURPOSES[req.body?.purpose];
    if (!p) throw new AppError("Unknown upload purpose.", 400);
    if (!p.roles.includes(req.user.role)) throw new AppError("You do not have permission to perform this action.", 403);

    const cfg = cloudinary.config();
    if (!cfg.cloud_name || !cfg.api_key || !cfg.api_secret) throw new AppError("Media storage is not configured.", 503);

    const timestamp = Math.round(Date.now() / 1000);
    const params = { folder: p.folder, allowed_formats: p.allowed_formats, timestamp };
    const signature = cloudinary.utils.api_sign_request(params, cfg.api_secret);

    res.json({
      success: true,
      data: {
        uploadUrl: `https://api.cloudinary.com/v1_1/${cfg.cloud_name}/${p.resourceType}/upload`,
        fields: { api_key: cfg.api_key, timestamp, signature, folder: p.folder, allowed_formats: p.allowed_formats },
        resourceType: p.resourceType,
        maxBytes: p.maxBytes,
      },
    });
  } catch (e) { next(e); }
});

module.exports = router;
