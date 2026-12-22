const jwt = require("jsonwebtoken");
const User = require("../../features/users/user.model");
const { PROFESSIONAL_ROLES } = User;

const unauth = (res, message, extra = {}) => res.status(401).json({ success: false, message, ...extra });

/** Verify a Bearer access token and load the user. Rejects tokens issued before a password change. */
async function resolveUser(token) {
  const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  const user = await User.findById(decoded.userId);
  if (!user || !user.isActive) return { user: null, decoded };
  if (user.passwordChangedAt && decoded.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
    return { user: null, decoded, stale: true };
  }
  return { user, decoded };
}

const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return unauth(res, "Not authenticated. No token provided.");
    }
    const { user } = await resolveUser(header.split(" ")[1]);
    if (!user) return unauth(res, "User no longer exists or is inactive.");
    req.user = user;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") return unauth(res, "Access token expired.", { code: "TOKEN_EXPIRED" });
    if (err.name === "JsonWebTokenError" || err.name === "NotBeforeError") return unauth(res, "Invalid token.");
    next(err); // genuine server/db error → 500, not a misleading 401
  }
};

const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: "You do not have permission to perform this action." });
  }
  next();
};

const requireApprovedProfessional = (req, res, next) => {
  if (req.user.role === "admin") return next();
  if (!PROFESSIONAL_ROLES.includes(req.user.role) || req.user.professionalDetails?.approvalStatus !== "approved") {
    return res.status(403).json({ success: false, message: "Your professional account is pending admin approval." });
  }
  next();
};

const optionalProtect = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (header && header.startsWith("Bearer ")) {
      const { user } = await resolveUser(header.split(" ")[1]);
      if (user) req.user = user;
    }
  } catch { /* anonymous */ }
  next();
};

module.exports = { protect, authorize, requireApprovedProfessional, optionalProtect, resolveUser };
