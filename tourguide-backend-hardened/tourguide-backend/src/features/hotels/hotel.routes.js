const express = require("express");
const router  = express.Router();
const ctrl    = require("./hotel.controller");
const { protect, authorize, requireApprovedProfessional } = require("../../core/middleware/auth");
const { hotelUpload } = require("../../integrations/cloudinary/uploads");

const hotelFields = hotelUpload.fields([
  { name: "coverImage",        maxCount: 1  },
  { name: "roomImages",        maxCount: 15 },
  { name: "surroundingImages", maxCount: 15 },
  { name: "areaImages",        maxCount: 15 },
  { name: "foodImages",        maxCount: 15 },
  { name: "images",            maxCount: 10 },
]);

router.get("/", ctrl.getAllHotels);
// Named BEFORE /:id
router.get("/partner/my",    protect, authorize("hotelPartner","admin"), requireApprovedProfessional, ctrl.getMyHotels);
router.post("/",             protect, authorize("hotelPartner","admin"), requireApprovedProfessional, hotelFields, ctrl.createHotel);
// Parameterised LAST
router.get("/:id",           ctrl.getHotelById);
router.put("/:id",           protect, authorize("hotelPartner","admin"), requireApprovedProfessional, hotelFields, ctrl.updateHotel);
router.delete("/:id",        protect, authorize("hotelPartner","admin"), requireApprovedProfessional, ctrl.deleteHotel);
router.post("/:id/condition",protect, authorize("hotelPartner","admin"), requireApprovedProfessional, ctrl.addConditionUpdate);
module.exports = router;
