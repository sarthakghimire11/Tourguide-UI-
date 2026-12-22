const LOG_LEVEL = { error: 0, warn: 1, info: 2, debug: 3 };
const CURRENT = LOG_LEVEL[process.env.LOG_LEVEL] ?? LOG_LEVEL.info;
const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

// Keys whose values must never reach logs.
const SENSITIVE = /pass(word)?|otp|code|token|secret|authorization|cookie|signature|api[-_]?key|mongo_?uri/i;

function redact(meta, depth = 0) {
  if (!meta || typeof meta !== "object" || depth > 3) return meta;
  if (Array.isArray(meta)) return meta.map((v) => redact(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(meta)) {
    out[k] = SENSITIVE.test(k) ? "[REDACTED]" : redact(v, depth + 1);
  }
  return out;
}

function emit(level, message, meta = {}) {
  if (LOG_LEVEL[level] > CURRENT) return;
  if (isTest && !process.env.LOG_IN_TESTS) return;
  const safe = redact(meta);
  const entry = { ts: new Date().toISOString(), level, message, ...safe };
  const out = level === "error" ? console.error : console.log;
  out(isProd ? JSON.stringify(entry) : `[${level.toUpperCase()}] ${message} ${JSON.stringify(safe)}`);
}

const logger = {
  error: (msg, meta) => emit("error", msg, meta),
  warn: (msg, meta) => emit("warn", msg, meta),
  info: (msg, meta) => emit("info", msg, meta),
  debug: (msg, meta) => emit("debug", msg, meta),
  redact,
};

module.exports = logger;
