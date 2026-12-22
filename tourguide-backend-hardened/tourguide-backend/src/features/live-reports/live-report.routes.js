const express = require("express");
const router  = express.Router();
const ctrl    = require("./live-report.controller");
const { protect, authorize, requireApprovedProfessional } = require("../../core/middleware/auth");
const { mongoIdParam, handleValidation } = require("../../shared/validators");
const { cleanupUploadsOnFailure } = require("../../integrations/cloudinary/cleanup");
const { galleryUpload } = require("../../integrations/cloudinary/uploads/images");

const PROF = ["hotelPartner","transportPartner","guidePartner","rentalPartner"];
const liveImages = galleryUpload("tourguide/live-reports").array("images", 8);

// Public — published feed + single report detail
router.get("/",            ctrl.getPublishedLiveReports);
router.get("/my/reports",  protect, authorize(...PROF, "admin"), ctrl.getMyLiveReports);
router.get("/admin/all",   protect, authorize("admin"), ctrl.getAdminLiveReports);
router.get("/:id",         mongoIdParam("id"), handleValidation, ctrl.getLiveReportById);

// Professional — submit
router.post("/", protect, authorize(...PROF, "admin"), requireApprovedProfessional, liveImages, cleanupUploadsOnFailure, ctrl.createLiveReport);

// Admin — edit / publish / take down
router.put("/:id",            protect, authorize("admin"), mongoIdParam("id"), handleValidation, liveImages, cleanupUploadsOnFailure, ctrl.updateLiveReport);
router.patch("/:id/publish",  protect, authorize("admin"), mongoIdParam("id"), handleValidation, ctrl.publishLiveReport);
router.patch("/:id/takedown", protect, authorize("admin"), mongoIdParam("id"), handleValidation, ctrl.takedownLiveReport);

module.exports = router;
