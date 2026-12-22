const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const config = require("../../config/env");

const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

const generateAccessToken = (user) =>
  jwt.sign({ userId: user._id, role: user.role }, config.JWT_ACCESS_SECRET, { expiresIn: config.JWT_ACCESS_EXPIRES });

const generateRefreshToken = (user) =>
  jwt.sign({ userId: user._id, jti: crypto.randomUUID() }, config.JWT_REFRESH_SECRET, { expiresIn: config.JWT_REFRESH_EXPIRES });

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

/** Same attributes must be used to set AND clear the cookie. */
const refreshCookieOptions = () => {
  const sameSite = config.COOKIE_SAMESITE;
  return {
    httpOnly: true,
    secure: config.isProd || sameSite === "none",
    sameSite,
    path: "/api/auth",   // sent to /refresh AND /logout (so logout can revoke); both require X-Requested-With
    maxAge: REFRESH_MS,
  };
};
const clearCookieOptions = () => {
  const { maxAge, ...rest } = refreshCookieOptions(); // eslint-disable-line no-unused-vars
  return rest;
};

module.exports = {
  REFRESH_MS,
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  refreshCookieOptions,
  clearCookieOptions,
};
