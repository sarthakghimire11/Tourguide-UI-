const multer = require("multer");
const { CloudinaryStorageEngine } = require("../storage.engine");

/** Identity / business documents: ALWAYS private (Cloudinary type "authenticated"), 10 MB. */
const documentUpload = (folder = "tourguide/documents") =>
  multer({
    storage: new CloudinaryStorageEngine({
      folder,
      resourceType: "auto",
      allowedMimes: ["application/pdf", "image/jpeg", "image/png"],
      maxBytes: 10 * 1024 * 1024,
      allPrivate: true,
    }),
    limits: { fileSize: 10 * 1024 * 1024, files: 3, fields: 30, parts: 40 },
  });

module.exports = { documentUpload };
