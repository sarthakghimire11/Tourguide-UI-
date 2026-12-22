const express = require("express");
const router  = express.Router();
const ctrl    = require("./transport.controller");
const { protect, authorize, requireApprovedProfessional } = require("../../core/middleware/auth");
const { transportUpload } = require("../../integrations/cloudinary/uploads");

const uploadFields = transportUpload.fields([
  { name: "coverImage", maxCount: 1 },
  { name: "images",     maxCount: 10 },
]);

router.get("/", ctrl.getAllTransport);
router.get("/partner/my", protect, authorize("transportPartner","admin"), requireApprovedProfessional, ctrl.getMyTransport);
router.post("/",          protect, authorize("transportPartner","admin"), requireApprovedProfessional, uploadFields, ctrl.createTransport);
router.get("/:id",        ctrl.getTransportById);
router.put("/:id",        protect, authorize("transportPartner","admin"), requireApprovedProfessional, uploadFields, ctrl.updateTransport);
router.delete("/:id",     protect, authorize("transportPartner","admin"), requireApprovedProfessional, ctrl.deleteTransport);
router.post("/:id/condition", protect, authorize("transportPartner","admin"), requireApprovedProfessional, ctrl.addConditionUpdate);
module.exports = router;
