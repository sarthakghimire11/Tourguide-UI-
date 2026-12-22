const crypto = require("crypto");
const config = require("../../config/env");

/** Cryptographically secure 6-digit code (uniform, no modulo bias). */
const generateOTP = () => String(crypto.randomInt(100000, 1000000));

/** HMAC (keyed) hash so a leaked DB cannot be brute-forced offline without the server secret. */
const hashOTP = (email, code) =>
  crypto.createHmac("sha256", config.OTP_PEPPER || "dev-only-pepper").update(`${email}:${code}`).digest("hex");

const safeEqualHex = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
};

module.exports = { generateOTP, hashOTP, safeEqualHex };
