const multer = require("multer");
const { CloudinaryStorageEngine } = require("../storage.engine");

const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const build = (folder, maxBytes, extra = {}, limits = {}) =>
  multer({
    storage: new CloudinaryStorageEngine({ folder, resourceType: "image", allowedMimes: ALLOWED_IMAGE_MIMES, maxBytes, ...extra }),
    limits: { fileSize: maxBytes, files: 30, fields: 60, parts: 100, ...limits },
  });

/** Profile / avatar images — 5 MB. `privateFields` are stored as Cloudinary "authenticated" assets. */
const profileUpload = (folder = "tourguide/profiles", opts = {}) => build(folder, 5 * 1024 * 1024, opts);
/** Gallery / listing images — 8 MB. */
const galleryUpload = (folder = "tourguide/gallery", opts = {}) => build(folder, 8 * 1024 * 1024, opts);

module.exports = { profileUpload, galleryUpload, ALLOWED_IMAGE_MIMES };
