/**
 * Central, validated configuration.
 * - Loads .env for local development (Render injects real env vars).
 * - In production, missing/weak security-critical settings abort startup
 *   instead of silently running insecurely.
 * Existing exports (PORT, NODE_ENV, MONGO_URI, CLIENT_URL, BACKEND_URL, JWT_*) are preserved.
 */
require("dotenv").config();

const NODE_ENV = (process.env.NODE_ENV || "development").trim();
const isProd = NODE_ENV === "production";
const isTest = NODE_ENV === "test";

const str = (k, d = "") => (process.env[k] ?? d).toString().trim();
const stripSlash = (s) => s.replace(/\/+$/, "");
const list = (v) => v.split(",").map((s) => stripSlash(s.trim())).filter(Boolean);
const int = (k, d) => {
  const n = parseInt(process.env[k], 10);
  return Number.isFinite(n) ? n : d;
};

const CLIENT_URLS = list(str("CLIENT_URL", "http://localhost:5173"));
if (!isProd) {
  for (const o of ["http://localhost:5173", "http://127.0.0.1:5173"]) {
    if (!CLIENT_URLS.includes(o)) CLIENT_URLS.push(o);
  }
}

const ESEWA_MODE = str("ESEWA_MODE", "sandbox").toLowerCase();

const EMAIL_PROVIDER = (
  str("EMAIL_PROVIDER") ||
  (str("BREVO_API_KEY") ? "brevo" : str("RESEND_API_KEY") ? "resend" : "smtp")
).toLowerCase();

const config = {
  NODE_ENV,
  isProd,
  isTest,
  PORT: int("PORT", 5000),
  HOST: "0.0.0.0",
  MONGO_URI: str("MONGO_URI"),
  CLIENT_URL: CLIENT_URLS[0],            // used to build links in emails / redirects
  CLIENT_URLS,                            // CORS allow-list
  BACKEND_URL: stripSlash(str("BACKEND_URL") || str("SERVER_URL")),
  TRUST_PROXY_HOPS: int("TRUST_PROXY_HOPS", isProd ? 2 : 0),

  JWT_ACCESS_SECRET: str("JWT_ACCESS_SECRET"),
  JWT_REFRESH_SECRET: str("JWT_REFRESH_SECRET"),
  JWT_ACCESS_EXPIRES: str("JWT_ACCESS_EXPIRES", "15m"),
  JWT_REFRESH_EXPIRES: str("JWT_REFRESH_EXPIRES", "7d"),
  OTP_PEPPER: str("OTP_PEPPER") || str("JWT_REFRESH_SECRET"),
  COOKIE_SAMESITE: str("COOKIE_SAMESITE", "strict").toLowerCase(),

  OTP_EXPIRES_MINUTES: int("OTP_EXPIRES_MINUTES", 10),
  OTP_MAX_ATTEMPTS: int("OTP_MAX_ATTEMPTS", 5),
  OTP_RESEND_COOLDOWN_SECONDS: int("OTP_RESEND_COOLDOWN_SECONDS", 60),
  OTP_MAX_SENDS_PER_HOUR: int("OTP_MAX_SENDS_PER_HOUR", 5),

  ESEWA_MODE,
  ESEWA_PRODUCT_CODE: str("ESEWA_PRODUCT_CODE", ESEWA_MODE === "live" ? "" : "EPAYTEST"),
  // Public, documented eSewa *sandbox* secret — never used in live mode.
  ESEWA_SECRET_KEY: str("ESEWA_SECRET_KEY", ESEWA_MODE === "live" ? "" : "8gBm/:&EnhH.1/q"),

  EMAIL_PROVIDER,
  BOOKING_HOLD_MINUTES: int("BOOKING_HOLD_MINUTES", 30),
  LOG_LEVEL: str("LOG_LEVEL", "info"),
};

function validate() {
  const problems = [];
  const need = (k, v) => { if (!v) problems.push(`${k} is required`); };

  need("MONGO_URI", config.MONGO_URI);
  need("JWT_ACCESS_SECRET", config.JWT_ACCESS_SECRET);
  need("JWT_REFRESH_SECRET", config.JWT_REFRESH_SECRET);

  if (isProd) {
    for (const k of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
      if (config[k] && config[k].length < 32) problems.push(`${k} must be at least 32 characters in production`);
    }
    if (config.JWT_ACCESS_SECRET && config.JWT_ACCESS_SECRET === config.JWT_REFRESH_SECRET) {
      problems.push("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ");
    }
    need("CLIENT_URL", str("CLIENT_URL"));
    need("BACKEND_URL", config.BACKEND_URL);
    if (!["brevo", "resend", "smtp"].includes(config.EMAIL_PROVIDER)) {
      problems.push(`EMAIL_PROVIDER must be brevo, resend or smtp (got "${config.EMAIL_PROVIDER}")`);
    }
    if (config.EMAIL_PROVIDER === "brevo") need("BREVO_API_KEY", str("BREVO_API_KEY"));
    if (config.EMAIL_PROVIDER === "resend") need("RESEND_API_KEY", str("RESEND_API_KEY"));
    if (config.EMAIL_PROVIDER === "smtp") {
      console.warn("[env] WARNING: EMAIL_PROVIDER=smtp — Render Free blocks SMTP ports 25/465/587; use brevo or resend there.");
    }
    for (const k of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) need(k, str(k));
  }
  if (!["sandbox", "live"].includes(ESEWA_MODE)) problems.push('ESEWA_MODE must be "sandbox" or "live"');
  if (ESEWA_MODE === "live") {
    need("ESEWA_PRODUCT_CODE (live)", config.ESEWA_PRODUCT_CODE);
    need("ESEWA_SECRET_KEY (live)", config.ESEWA_SECRET_KEY);
  }
  if (!["strict", "lax", "none"].includes(config.COOKIE_SAMESITE)) problems.push("COOKIE_SAMESITE must be strict, lax or none");
  return problems;
}

config.validate = validate;
module.exports = config;
