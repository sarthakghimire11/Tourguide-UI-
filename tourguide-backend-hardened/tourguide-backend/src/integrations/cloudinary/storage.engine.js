const path = require("path");
const { Transform, pipeline } = require("stream");
const { cloudinary } = require("../../config/cloudinary");

// Magic numbers: the declared MIME type (client controlled) must match the real bytes.
const MAGIC = {
  "image/jpeg": [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }],
  "image/png": [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
  "image/webp": [{ offset: 0, bytes: [0x52, 0x49, 0x46, 0x46], also: { offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] } }],
  "image/gif": [{ offset: 0, bytes: [0x47, 0x49, 0x46, 0x38] }],
  "application/pdf": [{ offset: 0, bytes: [0x25, 0x50, 0x44, 0x46] }],
  "video/mp4": [{ offset: 4, bytes: [0x66, 0x74, 0x79, 0x70] }],
  "video/quicktime": [
    { offset: 4, bytes: [0x66, 0x74, 0x79, 0x70] },
    { offset: 4, bytes: [0x6d, 0x6f, 0x6f, 0x76] },
    { offset: 4, bytes: [0x66, 0x72, 0x65, 0x65] },
    { offset: 4, bytes: [0x77, 0x69, 0x64, 0x65] },
  ],
  "video/webm": [{ offset: 0, bytes: [0x1a, 0x45, 0xdf, 0xa3] }],
};
const MAGIC_CHECK_MIN_BYTES = 12;

const matchAt = (buf, { offset, bytes }) =>
  buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);

function checkMagicBytes(buffer, mime) {
  const sigs = MAGIC[mime];
  if (!sigs) return false; // unknown type → reject (allow-list)
  return sigs.some((s) => matchAt(buffer, s) && (!s.also || matchAt(buffer, s.also)));
}

const resolveResourceType = (configuredType, mime) => {
  if (configuredType !== "auto") return configuredType;
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  return "raw"; // pdf
};

const EXT_FOR_MIME = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
  "application/pdf": "pdf", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
};
const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "gif", "pdf", "mp4", "mov", "webm"]);

const err = (message, code) => Object.assign(new Error(message), { code });

class CloudinaryStorageEngine {
  /**
   * @param {object} o
   * @param {string} o.folder
   * @param {"image"|"video"|"raw"|"auto"} o.resourceType
   * @param {string[]} o.allowedMimes
   * @param {number} o.maxBytes
   * @param {string[]} [o.privateFields] multer field names stored as Cloudinary type "authenticated"
   * @param {boolean} [o.allPrivate]    every file is private
   */
  constructor({ folder, resourceType = "auto", allowedMimes, maxBytes, privateFields = [], allPrivate = false }) {
    Object.assign(this, { folder, resourceType, allowedMimes, maxBytes, privateFields, allPrivate });
  }

  _handleFile(req, file, cb) {
    const mime = String(file.mimetype || "").toLowerCase();
    if (!this.allowedMimes || !this.allowedMimes.includes(mime)) {
      return cb(err(`File type not allowed: ${mime}`, "INVALID_MIME"));
    }
    const ext = path.extname(file.originalname || "").toLowerCase().slice(1);
    if (ext && !ALLOWED_EXT.has(ext)) return cb(err(`Extension not allowed: .${ext}`, "INVALID_EXT"));

    const isPrivate = this.allPrivate || this.privateFields.includes(file.fieldname);
    const deliveryType = isPrivate ? "authenticated" : "upload";
    const resourceType = resolveResourceType(this.resourceType, mime);
    const format = EXT_FOR_MIME[mime];
    const folder = isPrivate ? `${this.folder}-private`.replace(/^tourguide\//, "tourguide/private/") : this.folder;

    const base = [
      this.folder.replace(/\//g, "-"),
      Date.now(),
      Math.random().toString(36).slice(2, 8),
      path.parse(file.originalname || "file").name.replace(/[^\w-]+/g, "_").slice(0, 40),
    ].join("-");
    // Raw assets keep their extension inside the public_id (needed to serve a correct file type).
    const publicId = resourceType === "raw" ? `${base}.${format}` : base;

    let total = 0;
    let head = Buffer.alloc(0);
    let magicDone = false;
    const maxBytes = this.maxBytes;

    const guard = new Transform({
      transform(chunk, _enc, done) {
        total += chunk.length;
        if (maxBytes && total > maxBytes) {
          return done(err(`File too large. Max ${Math.round(maxBytes / 1024 / 1024)}MB`, "FILE_TOO_LARGE"));
        }
        if (!magicDone) {
          head = Buffer.concat([head, chunk]);
          if (head.length >= MAGIC_CHECK_MIN_BYTES) {
            magicDone = true;
            if (!checkMagicBytes(head, mime)) {
              return done(err(`File content does not match declared type: ${mime}`, "INVALID_MAGIC"));
            }
          }
        }
        done(null, chunk);
      },
      flush(done) {
        if (!magicDone && !checkMagicBytes(head, mime)) {
          return done(err(`File content does not match declared type: ${mime}`, "INVALID_MAGIC"));
        }
        done();
      },
    });

    let settled = false;
    const finish = (e, info) => {
      if (settled) return;
      settled = true;
      cb(e, info);
    };

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: resourceType,
        type: deliveryType,
        ...(resourceType === "raw" ? {} : { format }),
        overwrite: false,
      },
      (error, result) => {
        if (error) return finish(error);
        finish(null, {
          fieldname: file.fieldname,
          originalname: file.originalname,
          mimetype: file.mimetype,
          path: result.secure_url,
          filename: result.public_id,
          publicId: result.public_id,
          resourceType,
          deliveryType,
          format,
          size: result.bytes,
        });
      }
    );

    // pipeline handles back-pressure (bounded memory) and tears everything down on first error.
    pipeline(file.stream, guard, uploadStream, (e) => { if (e) finish(e); });
  }

  _removeFile(req, file, cb) {
    if (!file.publicId && !file.filename) return cb();
    cloudinary.uploader
      .destroy(file.publicId || file.filename, {
        resource_type: file.resourceType || "image",
        type: file.deliveryType || "upload",
      })
      .then(() => cb())
      .catch(() => cb()); // best effort
  }
}

module.exports = { CloudinaryStorageEngine, checkMagicBytes, MAGIC };
