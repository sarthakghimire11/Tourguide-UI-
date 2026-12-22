/**
 * CSRF defence for the cookie-authenticated endpoints (/auth/refresh, /auth/logout).
 * Layers: SameSite cookie + path-scoped cookie + this check. Browsers cannot attach a
 * custom header cross-site without a CORS pre-flight, and our CORS allow-list only
 * admits the real front-end origin.
 */
const { AppError } = require("../errors/AppError");

const requireXHR = (req, res, next) => {
  if (req.get("X-Requested-With") !== "XMLHttpRequest") {
    return next(new AppError("Missing required request header.", 403));
  }
  next();
};

module.exports = { requireXHR };
