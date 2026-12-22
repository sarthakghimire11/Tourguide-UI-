const express = require("express");
const router  = express.Router();
const ctrl    = require("./guide.controller");
const { protect, authorize, requireApprovedProfessional } = require("../../core/middleware/auth");
const { guideUpload, guidePostUpload } = require("../../integrations/cloudinary/uploads");
const { cleanupUploadsOnFailure } = require("../../integrations/cloudinary/cleanup");
const { body } = require("express-validator");
const { mongoIdParam, handleValidation } = require("../../shared/validators");

// Profile image + degree/certificate images (multiple, compulsory on create).
const guideFields = guideUpload.fields([
  { name: "profileImage", maxCount: 1  },
  { name: "degreeImages", maxCount: 12 },
]);

const postFields = guidePostUpload.fields([{ name: "images", maxCount: 8 }]);


router.get("/", ctrl.getAllGuides);

// ── Partner (guidePartner / admin) — specific paths BEFORE the /:id catch-all
router.get("/partner/my",     protect, authorize("guidePartner", "admin"), requireApprovedProfessional, ctrl.getMyGuideProfile);
router.post("/",              protect, authorize("guidePartner", "admin"), requireApprovedProfessional, guideFields, cleanupUploadsOnFailure, ctrl.createGuide);
router.put("/partner/update", protect, authorize("guidePartner", "admin"), requireApprovedProfessional, guideFields, cleanupUploadsOnFailure, ctrl.updateGuide);
router.post("/condition",     protect, authorize("guidePartner", "admin"), requireApprovedProfessional, ctrl.addConditionUpdate);

// Posts — places this guide has taken tourists.
router.post("/posts",              protect, authorize("guidePartner", "admin"), requireApprovedProfessional, postFields, ctrl.addPost);
router.delete("/posts/:postId",    protect, authorize("guidePartner", "admin"), requireApprovedProfessional, mongoIdParam("postId"), handleValidation, ctrl.deletePost);


router.get("/admin/all",        protect, authorize("admin"), ctrl.adminGetAllGuides);
router.patch("/admin/:id/verify", protect, authorize("admin"), mongoIdParam("id"), body("decision").isIn(["verified", "rejected"]).withMessage("Decision must be 'verified' or 'rejected'."), handleValidation, ctrl.verifyGuide);

// ── Public detail (kept last so it doesn't swallow the named routes above)
router.get("/:id", mongoIdParam("id"), handleValidation, ctrl.getGuideById);

module.exports = router;
