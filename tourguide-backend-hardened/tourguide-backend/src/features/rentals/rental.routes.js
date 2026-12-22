const express = require("express");
const router  = express.Router();
const ctrl    = require("./rental.controller");
const { protect, authorize, requireApprovedProfessional } = require("../../core/middleware/auth");
const { rentalUpload } = require("../../integrations/cloudinary/uploads");

const uploadImages = rentalUpload.fields([{ name: "images", maxCount: 8 }]);

router.get("/", ctrl.getAllRentals);
router.get("/partner/my", protect, authorize("rentalPartner","admin"), requireApprovedProfessional, ctrl.getMyRentals);
router.post("/",          protect, authorize("rentalPartner","admin"), requireApprovedProfessional, uploadImages, ctrl.createRental);
router.get("/:id",        ctrl.getRentalById);
router.put("/:id",        protect, authorize("rentalPartner","admin"), requireApprovedProfessional, uploadImages, ctrl.updateRental);
router.delete("/:id",     protect, authorize("rentalPartner","admin"), requireApprovedProfessional, ctrl.deleteRental);
module.exports = router;
