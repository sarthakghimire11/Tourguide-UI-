/**
 * Request hardening:
 *  - strips Mongo operator keys ("$ne", "$where", dotted keys) from body/query/params → NoSQL injection
 *  - collapses array/object query values to scalars (this API only uses scalar query params)
 *  - clamps `page` / `limit` so no endpoint can be asked for unbounded result sets
 */
const clean = (obj, depth = 0) => {
  if (!obj || typeof obj !== "object" || depth > 6) return obj;
  if (Array.isArray(obj)) return obj.map((v) => clean(v, depth + 1));
  for (const key of Object.keys(obj)) {
    if (key.startsWith("$") || key.includes(".")) delete obj[key];
    else obj[key] = clean(obj[key], depth + 1);
  }
  return obj;
};

const MAX_LIMIT = 100;

const sanitize = (req, res, next) => {
  if (req.body && typeof req.body === "object") clean(req.body);
  if (req.params && typeof req.params === "object") clean(req.params);

  if (req.query && typeof req.query === "object") {
    const q = {};
    for (const [k, v] of Object.entries(req.query)) {
      if (k.startsWith("$") || k.includes(".")) continue;
      if (Array.isArray(v)) {
        const last = v[v.length - 1];
        if (typeof last === "string") q[k] = last;
      } else if (typeof v === "string") {
        q[k] = v;
      }
    }
    if (q.limit !== undefined) {
      const n = parseInt(q.limit, 10);
      q.limit = String(Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_LIMIT) : 12);
    }
    if (q.page !== undefined) {
      const n = parseInt(q.page, 10);
      q.page = String(Number.isFinite(n) ? Math.max(n, 1) : 1);
    }
    // Express 4: req.query is a plain writable property.
    Object.defineProperty(req, "query", { value: q, writable: true, configurable: true, enumerable: true });
  }
  next();
};

module.exports = { sanitize, clean, MAX_LIMIT };
