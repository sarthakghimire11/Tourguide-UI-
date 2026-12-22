const { AppError } = require("../../core/errors/AppError");

const DAY_MS = 86_400_000;
const MAX_SPAN_DAYS = 60;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Accepts "YYYY-MM-DD" (or a full ISO string, truncated to its date) → UTC midnight Date. */
function parseDay(value, label = "date") {
  const s = String(value ?? "").slice(0, 10);
  if (!ISO.test(s)) throw new AppError(`A valid ${label} is required (YYYY-MM-DD).`, 400);
  const d = new Date(`${s}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new AppError(`A valid ${label} is required (YYYY-MM-DD).`, 400);
  return d;
}

const fmt = (d) => d.toISOString().slice(0, 10);

const todayUTC = () => parseDay(new Date().toISOString().slice(0, 10));

/** Allow "today" in any timezone ahead of UTC (Nepal is UTC+5:45): accept dates ≥ yesterday UTC. */
function assertNotPast(d, label) {
  if (d.getTime() < todayUTC().getTime() - DAY_MS) throw new AppError(`${label} cannot be in the past.`, 400);
}

/** [start, start+n) as YYYY-MM-DD strings. */
function dayList(start, n) {
  if (n > MAX_SPAN_DAYS) throw new AppError(`Bookings are limited to ${MAX_SPAN_DAYS} days.`, 400);
  return Array.from({ length: n }, (_, i) => fmt(new Date(start.getTime() + i * DAY_MS)));
}

const diffDays = (a, b) => Math.round((b.getTime() - a.getTime()) / DAY_MS);

const intIn = (v, min, max, label) => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (!Number.isInteger(n) || n < min || n > max) throw new AppError(`${label} must be a whole number between ${min} and ${max}.`, 400);
  return n;
};

module.exports = { parseDay, fmt, assertNotPast, dayList, diffDays, intIn, MAX_SPAN_DAYS, DAY_MS };
