/** Shared frontend utility helpers */

/** Convert ObjectId (string or object) to plain string */
export const toStr = (id) => (id?._id ? String(id._id) : String(id || ""));

/** Format date for display */
export const fmt = (date, opts) =>
  new Date(date).toLocaleDateString("en-NP", opts || { dateStyle: "medium" });

/** Clamp a number between min and max */
export const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

/** Pick the best available image from an array of candidates */
export const pickImage = (...candidates) => candidates.flat().find(Boolean) || null;

/** Format NPR currency */
export const npr = (n) => `NPR ${(n || 0).toLocaleString()}`;

/** Unique id for idempotent requests (chat messages). */
export const newClientId = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
