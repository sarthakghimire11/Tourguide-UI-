const express = require("express");
const router = express.Router();
const User = require("./user.model");
const { PROFESSIONAL_ROLES } = User;
const { protect, authorize, requireApprovedProfessional } = require("../../core/middleware/auth");
const { sendApprovalEmail } = require("../../integrations/email");
const { signedDownloadUrl } = require("../../integrations/cloudinary/cleanup");
const { mongoIdParam, handleValidation } = require("../../shared/validators");
const { parsePagination, paginatedResponse } = require("../../shared/utils/pagination");
const { AppError } = require("../../core/errors/AppError");
const logger = require("../../shared/utils/logger");

const DOC_KEYS = ["citizenshipDoc", "officeImage", "businessRegImage"];

/** Replace private-document references by short-lived signed URLs (same field names as before). */
const withSignedDocs = (userDoc) => {
  const u = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  const pd = u.professionalDetails;
  if (pd) {
    for (const k of DOC_KEYS) {
      const ref = pd.documents?.[k];
      if (ref?.publicId) pd[k] = signedDownloadUrl(ref); // else keep legacy public URL
    }
    delete pd.documents;
  }
  return u;
};

const ADMIN_FIELDS = "firstName lastName email role professionalDetails createdAt";

router.get("/me", protect, (req, res) => {
  const u = req.user;
  res.json({
    success: true,
    data: {
      id: u._id, _id: u._id,
      firstName: u.firstName, lastName: u.lastName, email: u.email, role: u.role,
      isEmailVerified: u.isEmailVerified,
      approvalStatus: PROFESSIONAL_ROLES.includes(u.role) ? u.professionalDetails?.approvalStatus : undefined,
    },
  });
});

const listProfessionals = async (req, res, next, status) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 50, maxLimit: 100 });
    // Role filter is essential: ordinary tourists must never appear in the professional queue.
    const filter = { role: { $in: PROFESSIONAL_ROLES }, "professionalDetails.approvalStatus": status };
    const [pros, total] = await Promise.all([
      User.find(filter).select(ADMIN_FIELDS).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    res.set("Cache-Control", "no-store");
    res.json({ success: true, data: pros.map(withSignedDocs), pagination: paginatedResponse([], total, page, limit).pagination });
  } catch (err) { next(err); }
};

router.get("/admin/pending-professionals", protect, authorize("admin"), (req, res, next) => listProfessionals(req, res, next, "pending"));

router.get("/admin/professionals", protect, authorize("admin"), (req, res, next) => {
  const status = ["pending", "approved", "rejected"].includes(req.query.status) ? req.query.status : "pending";
  return listProfessionals(req, res, next, status);
});

router.patch("/admin/professionals/:id/review", protect, authorize("admin"), mongoIdParam("id"), handleValidation, async (req, res, next) => {
  try {
    const { decision, reason } = req.body;
    if (!["approved", "rejected"].includes(decision)) throw new AppError('Decision must be "approved" or "rejected".', 400);
    if (decision === "rejected" && !String(reason || "").trim()) throw new AppError("A rejection reason is required.", 400);

    const user = await User.findOne({ _id: req.params.id, role: { $in: PROFESSIONAL_ROLES } });
    if (!user) throw new AppError("Professional not found.", 404);

    user.professionalDetails.approvalStatus = decision;
    user.professionalDetails.rejectionReason = decision === "rejected" ? String(reason).slice(0, 500) : undefined;
    user.professionalDetails.reviewedBy = req.user._id;
    user.professionalDetails.reviewedAt = new Date();
    await user.save();
    logger.info("Professional reviewed", { userId: String(user._id), decision, by: String(req.user._id) });

    let emailSent = true;
    try { await sendApprovalEmail(user, decision === "approved", reason); } catch { emailSent = false; }

    res.json({ success: true, message: `Professional ${decision}.`, emailSent });
  } catch (err) { next(err); }
});

router.get("/hotel-partner/dashboard", protect, authorize("hotelPartner"), requireApprovedProfessional, (req, res) => {
  res.json({ success: true, message: "Welcome to the hotel partner dashboard." });
});

module.exports = router;
