/** Server-side verification of assets that the BROWSER uploaded directly to Cloudinary. */
const { cloudinary } = require("../../config/cloudinary");
const { AppError } = require("../../core/errors/AppError");
const { MAX_VIDEO_BYTES } = require("./uploads/videos");

const VIDEO_FORMATS = ["mp4", "mov", "webm"];

/**
 * Confirms a client-supplied public_id really exists, lives in our folder, and respects type/size limits.
 * (Never trust a client-provided URL: only the public_id, which we resolve through the Admin API.)
 */
async function verifyDirectVideo(publicId, folder = "tourguide/content") {
  if (typeof publicId !== "string" || !publicId.startsWith(`${folder}/`) || publicId.length > 200 || /\.\./.test(publicId)) {
    throw new AppError("Invalid uploaded video reference.", 400);
  }
  let r;
  try {
    r = await cloudinary.api.resource(publicId, { resource_type: "video" });
  } catch (e) {
    if (e?.error?.http_code === 404 || e?.http_code === 404) throw new AppError("Uploaded video was not found. Please upload it again.", 400);
    throw new AppError("Could not verify the uploaded video right now. Please try again.", 503);
  }
  if (!VIDEO_FORMATS.includes(String(r.format).toLowerCase())) throw new AppError("Unsupported video format.", 400);
  if (r.bytes > MAX_VIDEO_BYTES) throw new AppError("Video is too large.", 400);
  if (r.type && r.type !== "upload") throw new AppError("Invalid uploaded video reference.", 400);
  return { videoUrl: r.secure_url, duration: Math.round(r.duration || 0), publicId: r.public_id, bytes: r.bytes };
}

module.exports = { verifyDirectVideo };
