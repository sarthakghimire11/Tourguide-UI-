const service = require("./booking.service");
const repo = require("./booking.repository");
const { parsePagination, paginatedResponse } = require("../../shared/utils/pagination");
const { sendBookingStatusEmail } = require("../../integrations/email");
const logger = require("../../shared/utils/logger");

const PAGE_DEFAULTS = { page: 1, limit: 50, maxLimit: 100 };
const STATUSES = ["pending", "confirmed", "cancelled", "completed"];

exports.createBooking = async (req, res, next) => {
  try {
    const booking = await service.createBooking(req.user._id, req.body);
    res.status(201).json({ success: true, message: "Booking created.", data: booking });
  } catch (err) { next(err); }
};

exports.getMyBookings = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, PAGE_DEFAULTS);
    const [bookings, total] = await Promise.all([
      service.getMyBookings(req.user._id, {}, { skip, limit }),
      repo.countAll({ user: req.user._id }),
    ]);
    res.json({ success: true, ...paginatedResponse(bookings, total, page, limit) });
  } catch (err) { next(err); }
};

exports.getBookingById = async (req, res, next) => {
  try {
    res.json({ success: true, data: await service.getBookingById(req.params.id, req.user) });
  } catch (err) { next(err); }
};

exports.cancelBooking = async (req, res, next) => {
  try {
    const booking = await service.cancelBooking(req.params.id, req.user._id, req.body.reason);
    res.json({ success: true, message: "Booking cancelled.", data: booking });
  } catch (err) { next(err); }
};

exports.updateBookingStatus = async (req, res, next) => {
  try {
    const booking = await service.updateBookingStatus(req.params.id, req.user, req.body);
    if (booking.user?.email) {
      sendBookingStatusEmail(booking.user, booking, req.body.status)
        .catch((e) => logger.warn("Status email failed", { error: e.message }));
    }
    res.json({ success: true, message: "Status updated.", data: booking });
  } catch (err) { next(err); }
};

exports.submitReview = async (req, res, next) => {
  try {
    const booking = await service.submitReview(req.params.id, req.user._id, req.body);
    res.json({ success: true, message: "Review submitted.", data: booking });
  } catch (err) { next(err); }
};

exports.getPartnerBookings = async (req, res, next) => {
  try {
    const { limit, skip } = parsePagination(req.query, { page: 1, limit: 100, maxLimit: 100 });
    const bookings = await service.getPartnerBookings(req.user, {}, { skip, limit });
    res.json({ success: true, data: bookings });
  } catch (err) { next(err); }
};

exports.adminGetAllBookings = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, PAGE_DEFAULTS);
    const filter = {};
    if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (["hotel", "transport", "rental", "guide"].includes(req.query.serviceType)) filter.serviceType = req.query.serviceType;
    const [bookings, total] = await Promise.all([repo.findAll(filter, { skip, limit }), repo.countAll(filter)]);
    res.json({ success: true, ...paginatedResponse(bookings, total, page, limit) });
  } catch (err) { next(err); }
};
