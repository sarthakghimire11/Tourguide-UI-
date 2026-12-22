const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../users/user.model");
const { PROFESSIONAL_ROLES } = User;
const config = require("../../config/env");
const logger = require("../../shared/utils/logger");
const { AppError, tooMany } = require("../../core/errors/AppError");
const { generateOTP, hashOTP, safeEqualHex } = require("../../shared/utils/otp");
const { sendOTPEmail, sendPasswordResetEmail } = require("../../integrations/email");
const { deleteAsset, toAssetRef } = require("../../integrations/cloudinary/cleanup");
const {
  generateAccessToken, generateRefreshToken, hashToken,
  refreshCookieOptions, clearCookieOptions, REFRESH_MS,
} = require("../../shared/utils/token");

const OTP_MS = config.OTP_EXPIRES_MINUTES * 60 * 1000;
const COOLDOWN_MS = config.OTP_RESEND_COOLDOWN_SECONDS * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_LOGIN_FAILURES = 10;
const LOCK_MS = 15 * 60 * 1000;
const MAX_SESSIONS = 5;

// bcrypt hash of a random string: compared when the account doesn't exist so response time
// doesn't reveal whether an email is registered.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(12).toString("hex"), 12);

const publicUser = (u) => ({
  id: u._id,
  _id: u._id,
  firstName: u.firstName,
  lastName: u.lastName,
  email: u.email,
  role: u.role,
  approvalStatus: PROFESSIONAL_ROLES.includes(u.role) ? u.professionalDetails?.approvalStatus : undefined,
});

const OTP_SELECT = "+otp.codeHash +otp.expiresAt +otp.attempts +otp.lastSentAt +otp.sendCount +otp.sendWindowStart";

/**
 * Create + send a fresh OTP, enforcing the PERSISTENT resend cooldown and hourly cap.
 * Resolves only if the email provider accepted the message; otherwise the cooldown is
 * refunded and a 503 is thrown (so the API never claims a delivery that didn't happen).
 */
async function issueOTP(user) {
  const now = Date.now();
  const o = user.otp || {};
  if (o.lastSentAt && now - o.lastSentAt.getTime() < COOLDOWN_MS) {
    throw tooMany(
      "Please wait before requesting another code.",
      Math.ceil((COOLDOWN_MS - (now - o.lastSentAt.getTime())) / 1000)
    );
  }
  let windowStart = o.sendWindowStart && now - o.sendWindowStart.getTime() < HOUR_MS ? o.sendWindowStart : new Date(now);
  let sendCount = windowStart === o.sendWindowStart ? o.sendCount || 0 : 0;
  if (sendCount >= config.OTP_MAX_SENDS_PER_HOUR) {
    throw tooMany("Too many verification codes requested. Try again later.", Math.ceil((HOUR_MS - (now - windowStart.getTime())) / 1000));
  }

  const code = generateOTP();
  const previous = { ...o };
  user.otp = {
    codeHash: hashOTP(user.email, code),
    expiresAt: new Date(now + OTP_MS),
    attempts: 0,
    lastSentAt: new Date(now),
    sendCount: sendCount + 1,
    sendWindowStart: windowStart,
  };
  await user.save();

  try {
    await sendOTPEmail(user.email, user.firstName, code);
  } catch (err) {
    // Refund the cooldown/counters so the user can retry immediately.
    const $set = { "otp.sendCount": previous.sendCount || 0 };
    const $unset = {};
    // `undefined` in $set is silently dropped by Mongoose, so previously-empty fields must be $unset.
    if (previous.lastSentAt) $set["otp.lastSentAt"] = previous.lastSentAt; else $unset["otp.lastSentAt"] = 1;
    if (previous.sendWindowStart) $set["otp.sendWindowStart"] = previous.sendWindowStart; else $unset["otp.sendWindowStart"] = 1;
    await User.updateOne({ _id: user._id }, { $set, ...(Object.keys($unset).length ? { $unset } : {}) });
    throw new AppError("We couldn't send the verification email right now. Please try again in a moment.", 503, { code: "EMAIL_SEND_FAILED" });
  }
}

// ── SIGNUP ─────────────────────────────────────────────────────────────────
exports.signup = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, role = "user", panNumber } = req.body;

    const existing = await User.findOne({ email }).select(OTP_SELECT);
    if (existing && existing.isEmailVerified) {
      throw new AppError("An account with this email already exists.", 409);
    }

    const isProfessional = PROFESSIONAL_ROLES.includes(role);
    let professionalDetails;
    if (isProfessional) {
      const files = req.files || {};
      const cit = files.citizenshipDoc?.[0], off = files.officeImage?.[0], biz = files.businessRegImage?.[0];
      if (!cit || !off || !biz) {
        throw new AppError("Citizenship document, office image, and business registration image are all required for professional signup.", 400);
      }
      professionalDetails = {
        panNumber,
        documents: { citizenshipDoc: toAssetRef(cit), officeImage: toAssetRef(off), businessRegImage: toAssetRef(biz) },
        approvalStatus: "pending",
      };
    }

    // Enforce the resend cooldown BEFORE touching an existing unverified record, so re-posting
    // the signup form can't be used to bypass the OTP rate limits.
    let user;
    if (existing) {
      const last = existing.otp?.lastSentAt;
      if (last && Date.now() - last.getTime() < COOLDOWN_MS) {
        throw tooMany("Please wait before requesting another code.", Math.ceil((COOLDOWN_MS - (Date.now() - last.getTime())) / 1000));
      }
      const oldDocs = existing.professionalDetails?.documents;
      existing.firstName = firstName;
      existing.lastName = lastName;
      existing.password = password;       // pre-save hook hashes
      existing.role = role;
      existing.professionalDetails = professionalDetails;
      user = await existing.save();
      // best-effort: drop the superseded private documents
      if (oldDocs && isProfessional) {
        for (const d of Object.values(oldDocs.toObject ? oldDocs.toObject() : oldDocs)) {
          if (d?.publicId) deleteAsset(d.publicId, d.resourceType, d.deliveryType);
        }
      }
    } else {
      user = await User.create({ firstName, lastName, email, password, role, professionalDetails });
    }

    await issueOTP(user);

    res.status(201).json({
      success: true,
      message: "Account created. Please check your email for the verification OTP.",
      data: { email: user.email, role: user.role },
    });
  } catch (err) { next(err); }
};

// ── VERIFY OTP ─────────────────────────────────────────────────────────────
const GENERIC_OTP_FAIL = "Invalid or expired code.";

exports.verifyOTP = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    // Consume an attempt FIRST (atomic) so parallel guesses can't exceed the cap.
    const user = await User.findOneAndUpdate(
      { email, isEmailVerified: false, "otp.codeHash": { $exists: true }, "otp.attempts": { $lt: config.OTP_MAX_ATTEMPTS } },
      { $inc: { "otp.attempts": 1 } },
      { new: true }
    ).select(OTP_SELECT);

    if (!user) {
      // Distinguish "locked out" from "nothing to verify" without revealing account existence:
      const locked = await User.exists({ email, isEmailVerified: false, "otp.attempts": { $gte: config.OTP_MAX_ATTEMPTS } });
      if (locked) {
        throw tooMany("Too many incorrect attempts. Please request a new code.", config.OTP_RESEND_COOLDOWN_SECONDS);
      }
      throw new AppError(GENERIC_OTP_FAIL, 400);
    }

    if (!user.otp.expiresAt || user.otp.expiresAt < new Date()) throw new AppError(GENERIC_OTP_FAIL, 400);

    if (!safeEqualHex(user.otp.codeHash, hashOTP(email, otp))) {
      const left = Math.max(config.OTP_MAX_ATTEMPTS - user.otp.attempts, 0);
      throw new AppError(left ? `Invalid code. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many incorrect attempts. Please request a new code.", left ? 400 : 429);
    }

    // One-time use: only the request that wins this atomic update verifies the account.
    const done = await User.findOneAndUpdate(
      { _id: user._id, isEmailVerified: false, "otp.codeHash": user.otp.codeHash },
      { $set: { isEmailVerified: true }, $unset: { otp: 1 } }
    );
    if (!done) throw new AppError(GENERIC_OTP_FAIL, 400);

    res.json({ success: true, message: "Email verified successfully. You can now log in." });
  } catch (err) { next(err); }
};

// ── RESEND OTP ─────────────────────────────────────────────────────────────
exports.resendOTP = async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email }).select(OTP_SELECT);
    if (user && !user.isEmailVerified) await issueOTP(user); // throws 429 / 503 honestly
    // Unknown or already-verified accounts get the same response (no enumeration).
    res.json({ success: true, message: "If the account exists and is unverified, a new code has been sent to your email." });
  } catch (err) { next(err); }
};

// ── LOGIN ──────────────────────────────────────────────────────────────────
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select("+password +loginFailures +lockUntil +refreshTokens");

    if (user?.lockUntil && user.lockUntil > new Date()) {
      throw tooMany("Too many failed attempts. Please try again later.", Math.ceil((user.lockUntil - Date.now()) / 1000));
    }

    const ok = user ? await user.comparePassword(password) : (await bcrypt.compare(String(password), DUMMY_HASH), false);
    if (!ok) {
      if (user) {
        const failures = (user.loginFailures || 0) + 1;
        const set = { loginFailures: failures };
        if (failures >= MAX_LOGIN_FAILURES) { set.lockUntil = new Date(Date.now() + LOCK_MS); set.loginFailures = 0; }
        await User.updateOne({ _id: user._id }, { $set: set });
      }
      throw new AppError("Invalid email or password.", 401);
    }

    if (!user.isEmailVerified) {
      throw new AppError("Please verify your email before logging in.", 403, { code: "EMAIL_NOT_VERIFIED" });
    }
    if (!user.isActive) throw new AppError("This account has been deactivated.", 403);
    if (PROFESSIONAL_ROLES.includes(user.role) && user.professionalDetails?.approvalStatus === "rejected") {
      throw new AppError(`Your professional application was rejected. Reason: ${user.professionalDetails.rejectionReason || "Not specified."}`, 403);
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    const now = new Date();
    user.refreshTokens = (user.refreshTokens || []).filter((t) => t.expiresAt > now);
    user.refreshTokens.push({ tokenHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + REFRESH_MS) });
    if (user.refreshTokens.length > MAX_SESSIONS) user.refreshTokens = user.refreshTokens.slice(-MAX_SESSIONS);
    user.loginFailures = 0;
    user.lockUntil = undefined;
    await user.save();

    res.cookie("refreshToken", refreshToken, refreshCookieOptions());
    res.json({ success: true, message: "Login successful.", data: { accessToken, user: publicUser(user) } });
  } catch (err) { next(err); }
};

// ── REFRESH (rotation + reuse detection) ───────────────────────────────────
exports.refresh = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) throw new AppError("No refresh token provided.", 401);

    let decoded;
    try {
      decoded = jwt.verify(token, config.JWT_REFRESH_SECRET);
    } catch {
      res.clearCookie("refreshToken", clearCookieOptions());
      throw new AppError("Invalid or expired refresh token.", 401);
    }

    const tokenHash = hashToken(token);
    // Atomic one-time use: pull the presented token; only one concurrent request can win.
    const user = await User.findOneAndUpdate(
      { _id: decoded.userId, refreshTokens: { $elemMatch: { tokenHash, expiresAt: { $gt: new Date() } } } },
      { $pull: { refreshTokens: { tokenHash } } },
      { new: true }
    ).select("+refreshTokens");

    if (!user) {
      // Valid signature but unknown/already-used token ⇒ possible theft: revoke every session.
      await User.updateOne({ _id: decoded.userId }, { $set: { refreshTokens: [] } });
      res.clearCookie("refreshToken", clearCookieOptions());
      throw new AppError("Session invalid. Please log in again.", 401);
    }
    if (!user.isActive) throw new AppError("User not found or inactive.", 401);

    const newRefreshToken = generateRefreshToken(user);
    await User.updateOne(
      { _id: user._id },
      { $push: { refreshTokens: { tokenHash: hashToken(newRefreshToken), expiresAt: new Date(Date.now() + REFRESH_MS) } } }
    );

    res.cookie("refreshToken", newRefreshToken, refreshCookieOptions());
    res.json({ success: true, data: { accessToken: generateAccessToken(user) } });
  } catch (err) { next(err); }
};

// ── LOGOUT ─────────────────────────────────────────────────────────────────
exports.logout = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) {
      const tokenHash = hashToken(token);
      await User.updateOne({ "refreshTokens.tokenHash": tokenHash }, { $pull: { refreshTokens: { tokenHash } } });
    }
    res.clearCookie("refreshToken", clearCookieOptions());
    res.json({ success: true, message: "Logged out successfully." });
  } catch (err) { next(err); }
};

// ── FORGOT / RESET PASSWORD ────────────────────────────────────────────────
const RESET_MS = 15 * 60 * 1000;
const GENERIC_RESET = "If that email exists, a reset link has been sent.";

exports.forgotPassword = async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email }).select("+passwordReset.requestedAt");
    if (!user || !user.isActive) return res.json({ success: true, message: GENERIC_RESET });

    // Persistent cooldown (silent: same generic response, no email).
    const last = user.passwordReset?.requestedAt;
    if (last && Date.now() - last.getTime() < COOLDOWN_MS) return res.json({ success: true, message: GENERIC_RESET });

    const raw = crypto.randomBytes(32).toString("hex");
    user.passwordReset = { tokenHash: crypto.createHash("sha256").update(raw).digest("hex"), expiresAt: new Date(Date.now() + RESET_MS), requestedAt: new Date() };
    await user.save();

    const resetUrl = `${config.CLIENT_URL}/reset-password?token=${raw}&email=${encodeURIComponent(user.email)}`;
    try {
      await sendPasswordResetEmail(user.email, user.firstName, resetUrl);
    } catch {
      await User.updateOne({ _id: user._id }, { $unset: { "passwordReset.requestedAt": 1 } });
      throw new AppError("We couldn't send the reset email right now. Please try again in a moment.", 503, { code: "EMAIL_SEND_FAILED" });
    }
    res.json({ success: true, message: GENERIC_RESET });
  } catch (err) { next(err); }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { email, token, password } = req.body;
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({ email }).select("+password +refreshTokens +passwordReset.tokenHash +passwordReset.expiresAt");
    const stored = user?.passwordReset?.tokenHash;
    const valid =
      stored && stored.length === tokenHash.length &&
      crypto.timingSafeEqual(Buffer.from(stored, "hex"), Buffer.from(tokenHash, "hex")) &&
      user.passwordReset.expiresAt > new Date();
    if (!valid) throw new AppError("Reset link is invalid or has expired.", 400);

    user.password = password;          // hashed by pre-save; sets passwordChangedAt (kills old access tokens)
    user.passwordReset = undefined;    // single use
    user.refreshTokens = [];           // sign out everywhere
    user.loginFailures = 0;
    user.lockUntil = undefined;
    await user.save();
    logger.info("Password reset completed", { userId: String(user._id) });
    res.json({ success: true, message: "Password reset successfully. You can now log in." });
  } catch (err) { next(err); }
};
