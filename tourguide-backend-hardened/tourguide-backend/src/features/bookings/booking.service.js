/**
 * Booking service — business rules.
 *  - strict server-side validation of every field that affects price or capacity
 *  - atomic capacity reservation (inventory ledger) → no overselling under concurrency
 *  - ownership checks against the ACTUAL service owner, not just the caller's role
 *  - guarded status transitions with atomic compare-and-set updates
 */
const crypto = require("crypto");
const mongoose = require("mongoose");

const repo = require("./booking.repository");
const Booking = require("./booking.model");
const inventory = require("./inventory.service");
const dates = require("./booking.dates");
const config = require("../../config/env");
const logger = require("../../shared/utils/logger");
const { AppError } = require("../../core/errors/AppError");
const {
  BOOKING_STATUS, CANCELLABLE_STATUSES, SERVICE_TYPES, TRANSITIONS, SERVICE_MODEL, ROLE_TO_SERVICE,
} = require("./booking.constants");

const getServiceModel = (type) => {
  const map = {
    hotel: () => require("../hotels/hotel.model"),
    transport: () => require("../transport/transport.model"),
    rental: () => require("../rentals/rental.model"),
    guide: () => require("../guides/guide.model"),
  };
  if (!map[type]) throw new AppError(`Invalid service type: ${type}`, 400);
  return map[type]();
};

const money = (n) => Math.round(n * 100) / 100;
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// ── Planning: validate + normalise + price + capacity, per service type ─────────────────────
const planners = {
  hotel(svc, d) {
    const room = svc.roomTypes?.find((r) => (r.typeName || r.name) === d.roomType);
    if (!room) throw new AppError("Room type not found in this hotel.", 400);
    const checkIn = dates.parseDay(d.checkIn, "check-in date");
    const checkOut = dates.parseDay(d.checkOut, "check-out date");
    dates.assertNotPast(checkIn, "Check-in date");
    const nights = dates.diffDays(checkIn, checkOut);
    if (nights < 1) throw new AppError("Check-out must be after check-in.", 400);
    const rooms = dates.intIn(d.numberOfRooms ?? 1, 1, Math.min(room.totalRooms, 20), "Number of rooms");
    const guests = dates.intIn(d.guests ?? 1, 1, rooms * room.maxGuests, "Number of guests");
    return {
      details: { roomType: room.typeName, numberOfRooms: rooms, checkIn, checkOut, guests },
      key: `hotel:${svc._id}:${room._id}`,
      capacity: room.totalRooms,
      qty: rooms,
      days: dates.dayList(checkIn, nights),
      amount: room.pricePerNight * rooms * nights,
      variant: String(room._id),
    };
  },

  transport(svc, d) {
    if (!mongoose.isValidObjectId(d.scheduleId)) throw new AppError("Schedule not found.", 400);
    const schedule = svc.schedules?.id(d.scheduleId);
    if (!schedule) throw new AppError("Schedule not found.", 400);
    const travelDate = dates.parseDay(d.travelDate, "travel date");
    dates.assertNotPast(travelDate, "Travel date");
    if (schedule.days?.length) {
      const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][travelDate.getUTCDay()];
      if (!schedule.days.includes(dow)) throw new AppError(`This departure does not run on ${dow}.`, 400);
    }
    const tripType = d.tripType === "round-trip" ? "round-trip" : "one-way";
    let returnDate;
    if (tripType === "round-trip") {
      if (svc.supportsRoundTrip === false) throw new AppError("Round trips are not offered for this vehicle.", 400);
      returnDate = dates.parseDay(d.returnDate, "return date");
      if (returnDate < travelDate) throw new AppError("Return date cannot be before the travel date.", 400);
    }
    const capacity = Math.min(schedule.availableSeats, schedule.totalSeats);
    const seats = dates.intIn(d.numberOfSeats ?? 1, 1, Math.max(Math.min(capacity, 20), 1), "Number of seats");
    const priceSeat = tripType === "round-trip" && schedule.priceRoundTrip > 0 ? schedule.priceRoundTrip : schedule.priceOneWay || 0;
    const days = [...new Set([dates.fmt(travelDate), ...(returnDate ? [dates.fmt(returnDate)] : [])])];
    return {
      details: {
        scheduleId: schedule._id, travelDate, returnDate, tripType, numberOfSeats: seats,
        passengerName: str(d.passengerName, 100), passengerPhone: str(d.passengerPhone, 30),
      },
      key: `transport:${svc._id}:${schedule._id}`,
      capacity,
      qty: seats,
      days,
      amount: priceSeat * seats,
      variant: tripType,
    };
  },

  rental(svc, d) {
    const startDate = dates.parseDay(d.startDate, "start date");
    const endDate = dates.parseDay(d.endDate, "end date");
    dates.assertNotPast(startDate, "Start date");
    const rentalDays = dates.diffDays(startDate, endDate);
    if (rentalDays < 1) throw new AppError("End date must be after start date.", 400);
    const quantity = dates.intIn(d.quantity ?? 1, 1, Math.min(svc.totalStock, 20), "Quantity");
    const rate = Number(svc.pricing?.perDay);
    const deposit = Number(svc.pricing?.deposit || 0);
    if (!Number.isFinite(rate) || rate < 0) throw new AppError("Rental pricing is not configured correctly.", 400);
    return {
      details: { startDate, endDate, quantity },
      key: `rental:${svc._id}`,
      capacity: svc.totalStock,
      qty: quantity,
      days: dates.dayList(startDate, rentalDays),
      amount: rate * quantity * rentalDays + deposit,
    };
  },

  guide(svc, d) {
    if (svc.availability === "unavailable") throw new AppError("This guide is currently unavailable.", 409);
    const startDate = dates.parseDay(d.startDate, "start date");
    dates.assertNotPast(startDate, "Start date");
    const isPackage = svc.pricingType === "package";
    const numberOfDays = isPackage ? 1 : dates.intIn(d.numberOfDays ?? 1, 1, dates.MAX_SPAN_DAYS, "Number of days");
    const groupSize = d.groupSize === undefined ? 1 : dates.intIn(d.groupSize, 1, 100, "Group size");
    let amount;
    if (isPackage) {
      amount = Number(svc.packagePrice);
      if (!Number.isFinite(amount) || amount < 0) throw new AppError("Guide package price is not configured correctly.", 400);
    } else {
      const rate = Number(svc.ratesPerDay);
      if (!Number.isFinite(rate) || rate < 0) throw new AppError("Guide daily rate is not configured correctly.", 400);
      amount = rate * numberOfDays;
    }
    const days = dates.dayList(startDate, numberOfDays);
    return {
      details: {
        startDate, endDate: new Date(startDate.getTime() + (numberOfDays - 1) * dates.DAY_MS),
        numberOfDays, groupSize, itineraryNote: str(d.itineraryNote, 500),
      },
      key: `guide:${svc._id}`,
      capacity: 1,            // a guide can lead one booking per day
      qty: 1,
      days,
      amount,
    };
  },
};

/** Kept for backwards compatibility with callers/tests that priced a booking directly. */
const calculateAmount = async (serviceType, serviceDoc, details) => money(planners[serviceType](serviceDoc, details || {}).amount);

const fingerprintOf = (userId, serviceId, plan) =>
  crypto.createHash("sha256")
    .update([String(userId), String(serviceId), plan.key, plan.days.join(","), plan.qty, plan.variant || ""].join("|"))
    .digest("hex");

// ── Create ──────────────────────────────────────────────────────────────────────────────────
const createBooking = async (userId, { serviceType, serviceId, details }) => {
  if (!SERVICE_TYPES.includes(serviceType)) throw new AppError(`Invalid service type: ${serviceType}`, 400);
  if (!mongoose.isValidObjectId(serviceId)) throw new AppError("Invalid service ID.", 400);

  const ServiceModel = getServiceModel(serviceType);
  const serviceDoc = await ServiceModel.findOne({ _id: serviceId, isActive: true });
  if (!serviceDoc) throw new AppError("Service not found or unavailable.", 404);
  if (String(serviceDoc.owner) === String(userId)) throw new AppError("You cannot book your own listing.", 400);

  const plan = planners[serviceType](serviceDoc, details && typeof details === "object" ? details : {});
  const totalAmount = money(plan.amount);
  if (!Number.isFinite(totalAmount) || totalAmount < 0) throw new AppError("Unable to calculate a valid booking amount.", 400);

  const fingerprint = fingerprintOf(userId, serviceId, plan);
  if (await Booking.exists({ fingerprint, active: true })) {
    throw new AppError("You already have an active booking for these exact details.", 409);
  }

  const reserved = await inventory.reserve({ key: plan.key, days: plan.days, qty: plan.qty, capacity: plan.capacity });
  if (!reserved) throw new AppError("Not enough availability for the selected dates/quantity.", 409);

  try {
    return await repo.create({
      user: userId,
      service: serviceId,
      serviceType,
      serviceModel: SERVICE_MODEL[serviceType],
      details: plan.details,
      totalAmount,
      status: BOOKING_STATUS.PENDING,
      payment: { status: "unpaid" },
      reservation: { key: plan.key, days: plan.days, qty: plan.qty, capacity: plan.capacity, released: false },
      holdExpiresAt: new Date(Date.now() + config.BOOKING_HOLD_MINUTES * 60_000),
      active: true,
      fingerprint,
    });
  } catch (err) {
    await inventory.release({ key: plan.key, days: plan.days, qty: plan.qty }); // never leak held capacity
    if (err.code === 11000) throw new AppError("You already have an active booking for these exact details.", 409);
    throw err;
  }
};

// ── Capacity release (idempotent) ───────────────────────────────────────────────────────────
const releaseReservation = async (bookingId) => {
  const b = await Booking.findOneAndUpdate(
    { _id: bookingId, "reservation.released": false, "reservation.key": { $exists: true } },
    { $set: { "reservation.released": true } },
    { new: true }
  );
  if (b?.reservation?.key) {
    await inventory.release({ key: b.reservation.key, days: b.reservation.days, qty: b.reservation.qty });
  }
};

// ── Reads ───────────────────────────────────────────────────────────────────────────────────
const getMyBookings = (userId, filters, page) => repo.findByUser(userId, filters, page);

const getBookingById = async (bookingId, requestingUser) => {
  const booking = await repo.findById(bookingId);
  if (!booking) throw new AppError("Booking not found.", 404);
  const isOwner = booking.user?._id?.toString() === requestingUser._id.toString();
  const isAdmin = requestingUser.role === "admin";
  if (!isOwner && !isAdmin) {
    // A partner may view bookings of services they own.
    const type = ROLE_TO_SERVICE[requestingUser.role];
    const owns = type && type === booking.serviceType &&
      (await getServiceModel(type).exists({ _id: booking.service?._id || booking.service, owner: requestingUser._id }));
    if (!owns) throw new AppError("Not authorized.", 403);
  }
  return booking;
};

// ── Cancel (tourist) ────────────────────────────────────────────────────────────────────────
const markCancelled = async (filter, by, reason) => {
  const cancelled = await Booking.findOneAndUpdate(
    { ...filter, status: { $in: CANCELLABLE_STATUSES } },
    { $set: { status: BOOKING_STATUS.CANCELLED, active: false, cancelledAt: new Date(), cancelledBy: by, ...(reason ? { cancellationReason: String(reason).slice(0, 500) } : {}) } },
    { new: true }
  );
  if (!cancelled) return null;
  await releaseReservation(cancelled._id);
  // Money already collected ⇒ flag for a verified refund (never auto-mark "refunded").
  if (cancelled.payment?.status === "paid" && !cancelled.payment.refund?.status) {
    await Booking.updateOne({ _id: cancelled._id }, { $set: { "payment.refund.status": "requested", "payment.refund.requestedAt": new Date() } });
  }
  return cancelled;
};

const cancelBooking = async (bookingId, userId, reason) => {
  const booking = await Booking.findById(bookingId).select("user status");
  if (!booking) throw new AppError("Booking not found.", 404);
  if (String(booking.user) !== String(userId)) throw new AppError("Not authorized.", 403);
  const done = await markCancelled({ _id: bookingId, user: userId }, userId, reason);
  if (!done) throw new AppError(`Cannot cancel a booking with status: ${booking.status}`, 409);
  return repo.findById(bookingId);
};

// ── Partner / admin status changes ─────────────────────────────────────────────────────────
const assertPartnerOwns = async (booking, user) => {
  if (user.role === "admin") return;
  const type = ROLE_TO_SERVICE[user.role];
  if (!type || type !== booking.serviceType) throw new AppError("Not authorized.", 403);
  const owns = await getServiceModel(type).exists({ _id: booking.service, owner: user._id });
  if (!owns) throw new AppError("Not authorized.", 403);
};

const updateBookingStatus = async (bookingId, user, { status, partnerNote }) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError("Booking not found.", 404);
  await assertPartnerOwns(booking, user);

  const allowed = TRANSITIONS[booking.status] || [];
  if (!allowed.includes(status)) {
    throw new AppError(`A ${booking.status} booking cannot be changed to ${status}.`, 409);
  }
  if (status === BOOKING_STATUS.COMPLETED && booking.payment?.status !== "paid") {
    throw new AppError("A booking can only be completed after payment.", 409);
  }

  if (status === BOOKING_STATUS.CANCELLED) {
    const done = await markCancelled({ _id: bookingId }, user._id, partnerNote);
    if (!done) throw new AppError("Booking status changed in the meantime. Please refresh.", 409);
    if (partnerNote) await Booking.updateOne({ _id: bookingId }, { $set: { partnerNote: String(partnerNote).slice(0, 500) } });
  } else {
    const upd = { status };
    if (partnerNote) upd.partnerNote = String(partnerNote).slice(0, 500);
    if (status === BOOKING_STATUS.COMPLETED) upd.active = false;
    const done = await Booking.findOneAndUpdate({ _id: bookingId, status: booking.status }, { $set: upd }, { new: true });
    if (!done) throw new AppError("Booking status changed in the meantime. Please refresh.", 409);
  }
  return repo.findById(bookingId);
};

// ── Reviews ─────────────────────────────────────────────────────────────────────────────────
const updateServiceRating = async (serviceId, serviceType) => {
  const [agg] = await Booking.aggregate([
    { $match: { service: new mongoose.Types.ObjectId(String(serviceId)), serviceType, "review.rating": { $exists: true } } },
    { $group: { _id: null, avg: { $avg: "$review.rating" }, n: { $sum: 1 } } },
  ]);
  if (!agg) return;
  await getServiceModel(serviceType).findByIdAndUpdate(serviceId, { averageRating: Math.round(agg.avg * 10) / 10, totalReviews: agg.n });
};

const submitReview = async (bookingId, userId, { rating, comment }) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError("Booking not found.", 404);
  if (String(booking.user) !== String(userId)) throw new AppError("Not authorized.", 403);
  if (booking.status !== BOOKING_STATUS.COMPLETED) throw new AppError("Can only review completed bookings.", 409);

  const saved = await Booking.findOneAndUpdate(
    { _id: bookingId, "review.rating": { $exists: false } },
    { $set: { review: { rating: Number(rating), comment: String(comment || "").slice(0, 1000), reviewedAt: new Date() } } },
    { new: true }
  );
  if (!saved) throw new AppError("You have already reviewed this booking.", 409);

  updateServiceRating(booking.service, booking.serviceType).catch((e) => logger.warn("Rating update failed", { error: e.message }));
  return saved;
};

// ── Partner listing ─────────────────────────────────────────────────────────────────────────
const getPartnerBookings = async (user, filters = {}, page = {}) => {
  if (user.role === "admin") return repo.findAll(filters, page);
  const serviceType = ROLE_TO_SERVICE[user.role];
  if (!serviceType) throw new AppError("Not a partner role.", 403);
  const services = await getServiceModel(serviceType).find({ owner: user._id }).select("_id");
  return repo.findByPartner(services.map((s) => s._id), serviceType, filters, page);
};

// ── Expiry of unpaid holds (called by jobs/bookingExpiry) ───────────────────────────────────
const expireUnpaidHolds = async (limit = 100) => {
  const stale = await Booking.find({
    status: BOOKING_STATUS.PENDING, "payment.status": "unpaid", active: true, holdExpiresAt: { $lt: new Date() },
  }).select("_id").limit(limit);
  let n = 0;
  for (const { _id } of stale) {
    const b = await Booking.findOneAndUpdate(
      { _id, status: BOOKING_STATUS.PENDING, "payment.status": "unpaid", holdExpiresAt: { $lt: new Date() } },
      { $set: { status: BOOKING_STATUS.CANCELLED, active: false, cancelledAt: new Date(), cancellationReason: "Payment was not completed in time." } },
      { new: true }
    );
    if (b) { await releaseReservation(b._id); n += 1; }
  }
  return n;
};

/**
 * Payment arrived for a booking whose hold had expired. Try to take the capacity back;
 * returns true if the booking could be revived (capacity still free), false otherwise.
 */
const reviveExpiredBooking = async (booking) => {
  const r = booking.reservation;
  if (!r?.key) return false;
  const ok = await inventory.reserve({ key: r.key, days: r.days, qty: r.qty, capacity: r.capacity });
  if (!ok) return false;
  try {
    await Booking.updateOne({ _id: booking._id }, { $set: { active: true, "reservation.released": false, status: BOOKING_STATUS.PENDING, cancellationReason: undefined } });
    return true;
  } catch (e) {
    await inventory.release({ key: r.key, days: r.days, qty: r.qty });
    return false; // e.g. fingerprint now taken by a newer identical booking
  }
};

module.exports = {
  createBooking, getMyBookings, getBookingById, cancelBooking, updateBookingStatus, submitReview,
  getPartnerBookings, calculateAmount, expireUnpaidHolds, reviveExpiredBooking, releaseReservation,
};
