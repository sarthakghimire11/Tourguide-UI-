const crypto = require("crypto");
const axios = require("axios");
const Booking = require("../bookings/booking.model");
const bookingService = require("../bookings/booking.service");
const { buildEsewaPayload, verifyEsewaSignature, ESEWA_VERIFY_URL, productCode } = require("../../integrations/payments/esewa/esewa");
const { sendBookingConfirmationEmail } = require("../../integrations/email");
const config = require("../../config/env");
const logger = require("../../shared/utils/logger");
const { AppError } = require("../../core/errors/AppError");

const clientUrl = () => config.CLIENT_URL;
const serverUrl = (req) => config.BACKEND_URL || `${req.protocol}://${req.get("host")}`;
const fail = (res, reason, extra = "") => res.redirect(`${clientUrl()}/payment/failure?reason=${reason}${extra}`);
const eq = (a, b) => Math.abs(Number(a) - Number(b)) < 0.005;

exports.initiatePayment = async (req, res, next) => {
  try {
    const booking = await Booking.findOne({ _id: req.body.bookingId, user: req.user._id });
    if (!booking) throw new AppError("Booking not found.", 404);
    if (booking.payment?.status === "paid") throw new AppError("This booking is already paid.", 400);
    if (booking.status !== "pending" || !booking.active) throw new AppError("This booking can no longer be paid.", 400);
    if (!(booking.totalAmount > 0)) throw new AppError("This booking has nothing to pay.", 400);

    const transactionUUID = `TG-${booking._id}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const payload = buildEsewaPayload({
      amount: booking.totalAmount,
      transactionUUID,
      successUrl: `${serverUrl(req)}/api/payment/esewa/success`,
      failureUrl: `${serverUrl(req)}/api/payment/esewa/failure`,
    });

    // Remember every attempt — a user may complete an earlier attempt after starting a new one.
    await Booking.updateOne(
      { _id: booking._id },
      { $set: { "payment.transactionId": transactionUUID, "payment.method": "esewa" }, $addToSet: { "payment.transactionIds": transactionUUID } }
    );
    res.json({ success: true, data: payload });
  } catch (err) { next(err); }
};

/** Ask eSewa itself whether this transaction is COMPLETE (the redirect alone is never trusted). */
const confirmWithEsewa = async (transaction_uuid, total_amount) => {
  const r = await axios.get(ESEWA_VERIFY_URL, {
    params: { product_code: productCode(), transaction_uuid, total_amount },
    timeout: 10_000,
  });
  return r.data || {};
};

exports.esewaSuccess = async (req, res) => {
  try {
    const encoded = req.query.data;
    if (typeof encoded !== "string" || !encoded) return fail(res, "missing_data");

    const { valid, decoded } = verifyEsewaSignature(encoded);
    if (!valid) return fail(res, "invalid_signature");
    const { transaction_uuid, total_amount } = decoded;
    if (decoded.product_code !== productCode()) return fail(res, "invalid_signature");

    let remote;
    try {
      remote = await confirmWithEsewa(transaction_uuid, total_amount);
    } catch (e) {
      logger.error("eSewa status check failed", { error: e.message });
      return fail(res, "server_error");
    }
    if (remote.status !== "COMPLETE") return fail(res, "not_complete");
    // The gateway's own record must agree with what the redirect claimed
    if (remote.transaction_uuid && remote.transaction_uuid !== transaction_uuid) return fail(res, "invalid_signature");
    if (remote.total_amount !== undefined && !eq(remote.total_amount, total_amount)) return fail(res, "amount_mismatch");

    const booking = await Booking.findOne({ "payment.transactionIds": transaction_uuid });
    if (!booking) return fail(res, "booking_not_found");
    if (!eq(total_amount, booking.totalAmount)) return fail(res, "amount_mismatch");

    const gatewayRef = String(remote.ref_id || decoded.transaction_code || "").slice(0, 100);
    const paidFields = {
      "payment.status": "paid", "payment.method": "esewa", "payment.transactionId": transaction_uuid,
      "payment.gatewayRef": gatewayRef, "payment.paidAt": new Date(), "payment.verifiedAt": new Date(), status: "confirmed",
    };

    // Atomic, idempotent claim: only the first verified callback flips unpaid → paid.
    let claimed = await Booking.findOneAndUpdate(
      { _id: booking._id, "payment.status": "unpaid", status: "pending" },
      { $set: paidFields, $unset: { holdExpiresAt: "" } },
      { new: true }
    );

    if (!claimed) {
      const now = await Booking.findById(booking._id);
      if (now.payment?.status === "paid") return res.redirect(`${clientUrl()}/payment/success?bookingId=${now._id}`); // replay
      // Paid after the hold expired / booking was cancelled: try to take the capacity back
      if (now.status === "cancelled" && now.payment?.status === "unpaid" && (await bookingService.reviveExpiredBooking(now))) {
        claimed = await Booking.findOneAndUpdate(
          { _id: now._id, "payment.status": "unpaid", status: "pending" },
          { $set: paidFields, $unset: { holdExpiresAt: "" } },
          { new: true }
        );
      }
      if (!claimed) {
        // Money was taken for a booking we cannot honour → record it and queue a verified refund.
        await Booking.updateOne(
          { _id: now._id, "payment.status": "unpaid" },
          { $set: { "payment.status": "paid", "payment.method": "esewa", "payment.gatewayRef": gatewayRef, "payment.paidAt": new Date(), "payment.verifiedAt": new Date(), "payment.refund.status": "requested", "payment.refund.requestedAt": new Date() } }
        );
        logger.warn("Payment received for a booking that could not be honoured; refund requested", { bookingId: String(now._id) });
        return fail(res, "booking_cancelled");
      }
    }

    const full = await Booking.findById(claimed._id).populate("user", "firstName lastName email").populate("service", "name vehicleName fullName");
    sendBookingConfirmationEmail(full.user, full).catch((e) => logger.warn("Payment confirmation email failed", { error: e.message }));
    return res.redirect(`${clientUrl()}/payment/success?bookingId=${claimed._id}`);
  } catch (err) {
    logger.error("eSewa callback error", { error: err.message });
    return fail(res, "server_error");
  }
};

// The browser landing here is NOT proof of anything, so it never changes booking state.
exports.esewaFailure = (req, res) => res.redirect(`${clientUrl()}/payment/failure?reason=user_cancelled`);

/**
 * Admin completes a refund that was REQUESTED (booking cancelled after payment).
 * Requires the gateway/manual refund reference so a refund is never recorded without evidence.
 */
exports.flagRefund = async (req, res, next) => {
  try {
    const reference = String(req.body?.reference || "").trim().slice(0, 100);
    if (!reference) throw new AppError("A refund reference (eSewa/bank transaction id) is required.", 400);
    const done = await Booking.findOneAndUpdate(
      { _id: req.params.bookingId, "payment.status": "paid", status: "cancelled", "payment.refund.status": "requested" },
      { $set: { "payment.status": "refunded", "payment.refund.status": "completed", "payment.refund.completedAt": new Date(), "payment.refund.completedBy": req.user._id, "payment.refund.reference": reference, "payment.refund.note": String(req.body?.note || "").slice(0, 300) } },
      { new: true }
    );
    if (!done) {
      const b = await Booking.findById(req.params.bookingId).select("_id");
      if (!b) throw new AppError("Booking not found.", 404);
      throw new AppError("No pending refund request exists for this booking (it must be paid and cancelled first).", 409);
    }
    res.json({ success: true, message: "Refund recorded." });
  } catch (err) { next(err); }
};

/** Admin worklist: cancelled-after-payment bookings awaiting a refund. */
exports.pendingRefunds = async (req, res, next) => {
  try {
    const data = await Booking.find({ "payment.refund.status": "requested" })
      .sort({ "payment.refund.requestedAt": 1 }).limit(100)
      .populate("user", "firstName lastName email").lean();
    res.json({ success: true, data });
  } catch (err) { next(err); }
};
