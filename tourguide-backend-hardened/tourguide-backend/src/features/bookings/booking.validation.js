const { body, param } = require("express-validator");
const { SERVICE_TYPES } = require("./booking.constants");

const idParam = param("id").isMongoId().withMessage("Invalid booking ID");

const createBookingRules = [
  body("serviceType").isIn(SERVICE_TYPES).withMessage(`Service type must be one of: ${SERVICE_TYPES.join(", ")}`),
  body("serviceId").isMongoId().withMessage("Invalid service ID"),
  body("details").isObject().withMessage("Booking details must be an object"),
];

const updateStatusRules = [
  idParam,
  body("status").isIn(["confirmed", "completed", "cancelled"]).withMessage("Invalid status value"),
  body("partnerNote").optional({ nullable: true }).isString().isLength({ max: 500 }).withMessage("Partner note too long"),
];

const cancelRules = [
  idParam,
  body("reason").optional({ nullable: true }).isString().isLength({ max: 500 }).withMessage("Cancellation reason too long"),
];

const reviewRules = [
  idParam,
  body("rating").isInt({ min: 1, max: 5 }).withMessage("Rating must be 1–5"),
  body("comment").optional({ nullable: true }).isString().isLength({ max: 1000 }).withMessage("Comment too long"),
];

const idOnlyRules = [idParam];

module.exports = { createBookingRules, updateStatusRules, cancelRules, reviewRules, idOnlyRules };
