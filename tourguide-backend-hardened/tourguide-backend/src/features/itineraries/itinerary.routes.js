const express = require("express");
const router  = express.Router();
const ctrl    = require("./itinerary.controller");
const { protect, authorize, optionalProtect, requireApprovedProfessional } = require("../../core/middleware/auth");
const { cleanupUploadsOnFailure } = require("../../integrations/cloudinary/cleanup");
const { mongoIdParam, handleValidation } = require("../../shared/validators");
const id = [mongoIdParam("id"), handleValidation];
const { itineraryUpload, contentUpload } = require("../../integrations/cloudinary/uploads");

const PARTNER_ROLES = ["hotelPartner","transportPartner","rentalPartner","guidePartner"];


router.get("/content/all",   ctrl.getAllContent);
router.get("/content/admin/all", protect, authorize("admin"), ctrl.adminGetAllContent);
router.get("/content/:id",   id, ctrl.getContentById);
router.post("/content",      protect, authorize("admin"),
  contentUpload.fields([{ name:"video", maxCount:1 },{ name:"thumbnail", maxCount:1 }]),
  cleanupUploadsOnFailure,
  ctrl.uploadContent);
router.put("/content/:id",   protect, authorize("admin"), id,
  contentUpload.fields([{ name:"thumbnail", maxCount:1 }]),
  ctrl.updateContent);
router.delete("/content/:id", protect, authorize("admin"), id, ctrl.deleteContent);


router.get("/admin/all", protect, authorize("admin"), ctrl.getAllItinerariesAdmin);

router.get("/", ctrl.getAllItineraries);

router.post("/",
  protect, authorize("admin"),
  itineraryUpload.fields([{ name:"coverImage", maxCount:1 }]),
  ctrl.createItinerary);
router.patch("/:id/publish",  protect, authorize("admin"), id, ctrl.togglePublish);

router.post("/:id/local-update",
  protect, authorize(...PARTNER_ROLES, "admin"), requireApprovedProfessional, id,
  ctrl.addLocalUpdate);

router.put("/:id",
  protect, authorize("admin"), id,
  itineraryUpload.fields([{ name:"coverImage", maxCount:1 }]),
  ctrl.updateItinerary);

router.get("/:id", id, optionalProtect, ctrl.getItineraryById);

module.exports = router;
