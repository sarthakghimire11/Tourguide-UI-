/** Best human-readable message from an Axios error (server `message`, then
 *  the first express-validator `errors[].msg`, then a fallback). */
export const apiError = (err, fallback = "Something went wrong.") => {
  const d = err?.response?.data;
  if (d?.message) return d.message;
  if (Array.isArray(d?.errors) && d.errors[0]) return d.errors[0].msg || d.errors[0].message || fallback;
  if (!err?.response) return "Cannot reach the server. Check your connection and try again.";
  return fallback;
};

/** Seconds to wait before retrying, from a 429 response (`retryAfter` body
 *  field or the standard Retry-After header). 0 if unknown. */
export const retryAfterSeconds = (err) => {
  const d = err?.response?.data;
  const h = err?.response?.headers?.["retry-after"];
  const n = Number(d?.retryAfter ?? h);
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : 0;
};
