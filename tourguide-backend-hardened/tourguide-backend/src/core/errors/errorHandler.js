const logger = require("../../shared/utils/logger");

const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (res.headersSent) return next(err);

  const isProd = process.env.NODE_ENV === "production";
  const send = (status, message, extra = {}) => {
    if (extra.retryAfter) res.set("Retry-After", String(extra.retryAfter));
    return res.status(status).json({ success: false, message, ...extra });
  };

  // Malformed / oversized request bodies (body-parser)
  if (err.type === "entity.parse.failed") return send(400, "Malformed JSON body.");
  if (err.type === "entity.too.large") return send(413, "Request body too large.");

  if (err.code === 11000) return send(409, "Duplicate value — this record already exists.");
  if (err.name === "CastError") return send(400, `Invalid ${err.path || "id"}.`);
  if (err.name === "ValidationError" && err.errors) {
    return send(400, Object.values(err.errors).map((e) => e.message).join(", "));
  }

  if (err.name === "MulterError") {
    const messages = {
      LIMIT_UNEXPECTED_FILE: `Unexpected file field "${err.field}". Please check the upload form.`,
      LIMIT_FILE_SIZE: "File is too large.",
      LIMIT_FILE_COUNT: "Too many files uploaded.",
      LIMIT_PART_COUNT: "Too many form parts.",
      LIMIT_FIELD_COUNT: "Too many form fields.",
    };
    return send(400, messages[err.code] || err.message);
  }
  if (["INVALID_MIME", "INVALID_EXT", "INVALID_MAGIC", "FILE_TOO_LARGE"].includes(err.code)) {
    return send(400, err.message);
  }

  // Operational errors thrown on purpose (AppError or legacy { status } errors).
  const status = err.statusCode || err.status;
  if (status && status >= 400 && status < 500) {
    return send(status, err.message, err.extra || {});
  }
  // Deliberate server-side AppErrors (e.g. 503 "e-mail provider unavailable") carry client-safe messages.
  if (err.name === "AppError" && status >= 500) {
    return send(status, err.message, err.extra || {});
  }

  logger.error("Unhandled request error", {
    method: req.method, path: req.path, error: err.message, stack: isProd ? undefined : err.stack,
  });
  return send(status || 500, isProd ? "Something went wrong on our end." : err.message);
};

const notFound = (req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found.` });
};

module.exports = { errorHandler, notFound };
