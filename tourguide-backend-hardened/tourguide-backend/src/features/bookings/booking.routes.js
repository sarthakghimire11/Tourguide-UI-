const express = require("express");
const router = express.Router();
const ctrl = require("./booking.controller");
const { protect, authorize, requireApprovedProfessional } = require("../../core/middleware/auth");
const { handleValidation } = require("../../shared/validators");
const rules = require("./booking.validation");
const { PARTNER_ROLES } = require("./booking.constants");

router.use(protect);

router.post("/", authorize("user"), rules.createBookingRules, handleValidation, ctrl.createBooking);
router.get("/my", authorize("user"), ctrl.getMyBookings);
router.get("/partner/incoming", authorize(...PARTNER_ROLES), requireApprovedProfessional, ctrl.getPartnerBookings);
router.get("/admin/all", authorize("admin"), ctrl.adminGetAllBookings);

router.get("/:id", rules.idOnlyRules, handleValidation, ctrl.getBookingById);
router.patch("/:id/cancel", authorize("user"), rules.cancelRules, handleValidation, ctrl.cancelBooking);
router.post("/:id/review", authorize("user"), rules.reviewRules, handleValidation, ctrl.submitReview);
router.patch("/:id/status", authorize(...PARTNER_ROLES), requireApprovedProfessional, rules.updateStatusRules, handleValidation, ctrl.updateBookingStatus);

module.exports = router;
