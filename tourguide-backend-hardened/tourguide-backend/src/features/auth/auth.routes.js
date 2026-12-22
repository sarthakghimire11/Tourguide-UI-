const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const { upload } = require("../../integrations/cloudinary/uploads");
const { cleanupUploadsOnFailure } = require("../../integrations/cloudinary/cleanup");
const { requireXHR } = require("../../core/middleware/csrf");
const {
  signupRules, loginRules, otpRules, emailOnlyRules, resetPasswordRules, handleValidation,
} = require("../../shared/validators/index");
const authController = require("./auth.controller");

const tooManyJson = (message) => (req, res) =>
  res.status(429).json({ success: false, message });
const limiter = (opts) =>
  rateLimit({ standardHeaders: true, legacyHeaders: false, skip: () => process.env.NODE_ENV === "test" && !process.env.TEST_RATE_LIMITS, ...opts });

const authLimiter = limiter({ windowMs: 15 * 60 * 1000, max: 20, handler: tooManyJson("Too many attempts. Please try again later.") });
const otpLimiter = limiter({ windowMs: 10 * 60 * 1000, max: 20, handler: tooManyJson("Too many attempts. Please try again later.") });
// Per-account limiter (keyed by the e-mail in the body) so rotating IPs doesn't help credential stuffing.
const loginAccountLimiter = limiter({
  windowMs: 15 * 60 * 1000, max: 15,
  keyGenerator: (req) => `acct:${String(req.body?.email || "").toLowerCase().slice(0, 120)}`,
  handler: tooManyJson("Too many attempts. Please try again later."),
});

const professionalDocFields = upload.fields([
  { name: "citizenshipDoc", maxCount: 1 },
  { name: "officeImage", maxCount: 1 },
  { name: "businessRegImage", maxCount: 1 },
]);

router.post("/signup", authLimiter, professionalDocFields, cleanupUploadsOnFailure, signupRules, handleValidation, authController.signup);
router.post("/verify-otp", otpLimiter, otpRules, handleValidation, authController.verifyOTP);
router.post("/resend-otp", otpLimiter, emailOnlyRules, handleValidation, authController.resendOTP);
router.post("/login", authLimiter, loginRules, handleValidation, loginAccountLimiter, authController.login);
router.post("/refresh", requireXHR, authController.refresh);
router.post("/logout", requireXHR, authController.logout);
router.post("/forgot-password", authLimiter, emailOnlyRules, handleValidation, authController.forgotPassword);
router.post("/reset-password", authLimiter, resetPasswordRules, handleValidation, authController.resetPassword);

module.exports = router;
