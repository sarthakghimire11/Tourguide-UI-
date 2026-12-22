/** Small helpers shared by the partner-listing controllers (hotels / transport / rentals / guides). */
const { AppError } = require("../../core/errors/AppError");
const { parsePagination } = require("./pagination");

/** Parse a JSON-encoded multipart field; bad JSON is a 400, never an unhandled 500. */
const parseJSONField = (value, label, fallback) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { throw new AppError(`"${label}" must be valid JSON.`, 400); }
};

const parseList = (value) => {
  if (Array.isArray(value)) return value.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof value !== "string" || !value.trim()) return [];
  try { const v = JSON.parse(value); if (Array.isArray(v)) return v.map(String); } catch { /* comma list */ }
  return value.split(",").map((s) => s.trim()).filter(Boolean);
};

/** Owner can touch their own listing; admin can touch any. */
const ownedBy = (user, id) => (user.role === "admin" ? { _id: id } : { _id: id, owner: user._id });

const page = (query, limit = 12) => parsePagination(query, { page: 1, limit, maxLimit: 50 });

const paged = (res, data, total, p) =>
  res.json({ success: true, data, pagination: { total, page: p.page, limit: p.limit, pages: Math.ceil(total / p.limit) } });

const CONDITION_FIELDS = ["weather", "roadCondition", "nearbyAttractions", "typicalTourDays", "stations", "note"];
const pickCondition = (body = {}) => {
  const out = {};
  for (const k of CONDITION_FIELDS) if (body[k] !== undefined) out[k] = body[k];
  return out;
};

module.exports = { parseJSONField, parseList, ownedBy, page, paged, pickCondition };
