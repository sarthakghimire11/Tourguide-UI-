/** Operational error with an HTTP status; message is safe to show to the client. */
class AppError extends Error {
  constructor(message, statusCode = 400, extra = {}) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.extra = extra; // e.g. { code: "EMAIL_NOT_VERIFIED", retryAfter: 30 }
  }
}
const badRequest = (m, extra) => new AppError(m, 400, extra);
const unauthorized = (m, extra) => new AppError(m, 401, extra);
const forbidden = (m = "You do not have permission to perform this action.", extra) => new AppError(m, 403, extra);
const notFound = (m = "Not found.", extra) => new AppError(m, 404, extra);
const conflict = (m, extra) => new AppError(m, 409, extra);
const tooMany = (m, retryAfter) => new AppError(m, 429, { retryAfter });

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict, tooMany };
