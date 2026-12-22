/**
 * Cloudinary cleanup + private-asset helpers.
 */
const { cloudinary } = require("../../config/cloudinary");
const logger = require("../../shared/utils/logger");

const SIGNED_URL_TTL_SECONDS = 5 * 60;

/** Delete one asset. Never throws. */
const deleteAsset = async (publicId, resourceType = "image", type = "upload") => {
  if (!publicId) return;
  try {
    const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, type });
    if (result.result !== "ok" && result.result !== "not found") {
      logger.warn("Cloudinary delete unexpected result", { publicId, result: result.result });
    }
    return result;
  } catch (err) {
    logger.error("Cloudinary delete failed", { publicId, error: err.message });
  }
};

/** Delete many PUBLIC assets of one resource type. Never throws. */
const deleteAssets = async (publicIds = [], resourceType = "image") => {
  const ids = publicIds.filter(Boolean);
  if (!ids.length) return;
  try {
    await cloudinary.api.delete_resources(ids, { resource_type: resourceType });
  } catch (err) {
    logger.error("Cloudinary bulk delete failed", { count: ids.length, error: err.message });
  }
};

/** "https://res.cloudinary.com/c/image/upload/v123/tourguide/hotels/file.jpg" → "tourguide/hotels/file" */
const extractPublicId = (url = "") => {
  if (!url) return null;
  const match = String(url).match(/upload\/(?:v\d+\/)?(.+?)(?:\.[^./]+)?$/);
  return match ? match[1] : null;
};

/** Flatten multer's req.file / req.files (array or fields object) into one list. */
const collectUploaded = (req) => {
  const out = [];
  if (req.file) out.push(req.file);
  if (Array.isArray(req.files)) out.push(...req.files);
  else if (req.files && typeof req.files === "object") Object.values(req.files).forEach((a) => out.push(...a));
  return out.filter((f) => f && (f.publicId || f.filename));
};

/**
 * Route middleware: if the request ends with an error status after files were already stored in
 * Cloudinary (validation failed, duplicate, 4xx/5xx …) delete those orphans.
 */
const cleanupUploadsOnFailure = (req, res, next) => {
  res.on("finish", () => {
    if (res.statusCode < 400) return;
    for (const f of collectUploaded(req)) {
      deleteAsset(f.publicId || f.filename, f.resourceType || "image", f.deliveryType || "upload");
    }
  });
  next();
};

/** Short-lived signed download URL for a PRIVATE asset ref { publicId, resourceType, format, deliveryType }. */
const signedDownloadUrl = (ref, ttlSeconds = SIGNED_URL_TTL_SECONDS) => {
  if (!ref || !ref.publicId) return null;
  const resourceType = ref.resourceType || "image";
  return cloudinary.utils.private_download_url(
    ref.publicId,
    resourceType === "raw" ? "" : ref.format || "",
    {
      resource_type: resourceType,
      type: ref.deliveryType || "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + ttlSeconds,
    }
  );
};

const toAssetRef = (f) => ({
  publicId: f.publicId || f.filename,
  resourceType: f.resourceType || "image",
  deliveryType: f.deliveryType || "authenticated",
  format: f.format,
  bytes: f.size,
});

module.exports = {
  deleteAsset, deleteAssets, extractPublicId,
  collectUploaded, cleanupUploadsOnFailure, signedDownloadUrl, toAssetRef, SIGNED_URL_TTL_SECONDS,
};
