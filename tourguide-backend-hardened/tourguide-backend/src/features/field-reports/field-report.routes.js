const express = require("express");
const router  = express.Router();
const ctrl    = require("./field-report.controller");
const { protect, authorize, requireApprovedProfessional } = require("../../core/middleware/auth");

const { mongoIdParam, handleValidation } = require("../../shared/validators");

const PROF = ["hotelPartner","transportPartner","guidePartner","rentalPartner"];

// Public — tourists can read alerts
router.get("/",                       ctrl.getReports);
router.get("/itinerary/:itineraryId", mongoIdParam("itineraryId"), handleValidation, ctrl.getReportsForItinerary);

// Professionals — post field alerts
router.post("/",  protect, authorize(...PROF, "admin"), requireApprovedProfessional, ctrl.createReport);
router.get("/my", protect, authorize(...PROF, "admin"), ctrl.getMyReports);

// Admin — verify / delete
router.patch("/:id/verify", protect, authorize("admin"), mongoIdParam("id"), handleValidation, ctrl.verifyReport);
router.delete("/:id",       protect, authorize("admin"), mongoIdParam("id"), handleValidation, ctrl.deleteReport);

module.exports = router;
