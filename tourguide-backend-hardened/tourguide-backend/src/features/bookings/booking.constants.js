const BOOKING_STATUS = Object.freeze({
  PENDING: "pending",
  CONFIRMED: "confirmed",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
});

const PAYMENT_STATUS = Object.freeze({ UNPAID: "unpaid", PAID: "paid", REFUNDED: "refunded" });

const SERVICE_TYPES = Object.freeze(["hotel", "transport", "rental", "guide"]);

const CANCELLABLE_STATUSES = [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED];

// Allowed status transitions (partner / admin). Terminal states have no exits.
const TRANSITIONS = Object.freeze({
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
});

const PARTNER_ROLES = Object.freeze(["hotelPartner", "transportPartner", "rentalPartner", "guidePartner", "admin"]);

const SERVICE_MODEL = Object.freeze({ hotel: "Hotel", transport: "Transport", rental: "Rental", guide: "Guide" });
const ROLE_TO_SERVICE = Object.freeze({
  hotelPartner: "hotel", transportPartner: "transport", rentalPartner: "rental", guidePartner: "guide",
});

module.exports = {
  BOOKING_STATUS, PAYMENT_STATUS, SERVICE_TYPES, CANCELLABLE_STATUSES, TRANSITIONS,
  PARTNER_ROLES, SERVICE_MODEL, ROLE_TO_SERVICE,
};
