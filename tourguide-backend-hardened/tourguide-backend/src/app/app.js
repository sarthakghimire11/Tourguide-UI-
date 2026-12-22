const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const config = require("../config/env");
const { isDbReady } = require("../config/database");
const { errorHandler, notFound } = require("../core/errors/errorHandler");
const { sanitize } = require("../core/middleware/sanitize");
const registerRoutes = require("./routes");

const app = express();
app.disable("x-powered-by");

// Render (and Vercel in front of it) terminate TLS and add X-Forwarded-For hops.
// Configurable so rate limits key on the real client IP, not on a proxy.
if (config.TRUST_PROXY_HOPS > 0) app.set("trust proxy", config.TRUST_PROXY_HOPS);

app.locals.shuttingDown = false;

// ── Health (registered first: no auth, no rate limit, no DB dependency for liveness) ───────────
// /health        → liveness: the process is up. Use THIS for Render's health check, so a short
//                  MongoDB blip doesn't make Render restart a perfectly good server.
// /health/ready  → readiness: also needs MongoDB (503 otherwise / while shutting down).
app.get("/health", (req, res) => res.status(200).json({ status: "ok", uptime: Math.round(process.uptime()) }));
const readiness = (req, res) => {
  const ready = isDbReady() && !app.locals.shuttingDown;
  res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "unavailable", db: isDbReady() ? "up" : "down" });
};
app.get("/health/ready", readiness);
app.get("/api/health", (req, res) => res.json({ success: true, message: "TourGuide UI API running.", db: isDbReady() ? "up" : "down" }));
app.get("/", (req, res) => res.json({ success: true, message: "TourGuide UI API. See /health or /api/* for endpoints." }));

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// CORS allow-list from CLIENT_URL (comma-separated). Requests with no Origin (curl, eSewa redirects,
// server-to-server) are not browser cross-origin calls and are allowed through.
app.use(cors({
  origin(origin, cb) {
    if (!origin || config.CLIENT_URLS.includes(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  maxAge: 600,
}));

// API responses carry per-user data and tokens: never let a CDN/browser cache them.
app.use("/api", (req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());
app.use(sanitize);

if (process.env.DEBUG_IP === "true") {
  // Temporary helper for verifying TRUST_PROXY_HOPS after the first deploy. Remove afterwards.
  app.get("/api/_debug/ip", (req, res) => res.json({ ip: req.ip, xff: req.headers["x-forwarded-for"] }));
}

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false,
  skip: () => config.isTest && !process.env.TEST_RATE_LIMITS,
  handler: (req, res) => res.status(429).json({ success: false, message: "Too many requests. Please slow down." }),
});
app.use("/api", globalLimiter);

// Reject new API work while draining on shutdown
app.use("/api", (req, res, next) => {
  if (!app.locals.shuttingDown) return next();
  res.set("Connection", "close");
  res.status(503).json({ success: false, message: "Server is restarting. Please retry shortly." });
});

registerRoutes(app);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
