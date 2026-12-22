const Booking = require("./booking.model");

const findById = (id) =>
  Booking.findById(id)
    .populate("user", "firstName lastName email")
    .populate("service", "name vehicleName fullName location");

const findByUser = (userId, filters = {}, { skip = 0, limit = 50 } = {}) =>
  Booking.find({ user: userId, ...filters })
    .populate("service", "name vehicleName fullName coverImage")
    .sort({ createdAt: -1 }).skip(skip).limit(limit);

const findByPartner = (serviceIds, serviceType, filters = {}, { skip = 0, limit = 100 } = {}) =>
  Booking.find({ service: { $in: serviceIds }, serviceType, ...filters })
    .populate("user", "firstName lastName email")
    .populate("service", "name vehicleName fullName")
    .sort({ createdAt: -1 }).skip(skip).limit(limit);

const findAll = (filters = {}, { skip = 0, limit = 50 } = {}) =>
  Booking.find(filters)
    .populate("user", "firstName lastName email")
    .populate("service", "name vehicleName fullName")
    .sort({ createdAt: -1 }).skip(skip).limit(limit);

const countAll = (filters = {}) => Booking.countDocuments(filters);
const create = (data) => Booking.create(data);
const save = (booking) => booking.save();

const findByTransactionId = (transactionId) =>
  Booking.findOne({ "payment.transactionIds": transactionId })
    .populate("user", "firstName lastName email")
    .populate("service", "name vehicleName fullName");

module.exports = { findById, findByUser, findByPartner, findAll, countAll, create, save, findByTransactionId };
