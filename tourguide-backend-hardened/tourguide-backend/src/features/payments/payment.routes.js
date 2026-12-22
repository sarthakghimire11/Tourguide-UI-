const express = require("express");
const router = express.Router();
const ctrl = require("./payment.controller");
const { protect, authorize } = require("../../core/middleware/auth");
const { body, param } = require("express-validator");
const { handleValidation } = require("../../shared/validators");

router.post("/initiate", protect, authorize("user"), body("bookingId").isMongoId().withMessage("Invalid booking ID"), handleValidation, ctrl.initiatePayment);

// eSewa redirects the browser here (no auth). Success is verified server-side with eSewa.
router.get("/esewa/success", ctrl.esewaSuccess);
router.get("/esewa/failure", ctrl.esewaFailure);

router.get("/refunds/pending", protect, authorize("admin"), ctrl.pendingRefunds);
router.patch("/refund/:bookingId", protect, authorize("admin"), param("bookingId").isMongoId(), handleValidation, ctrl.flagRefund);

module.exports = router;
