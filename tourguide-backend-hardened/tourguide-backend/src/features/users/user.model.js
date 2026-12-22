const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const PROFESSIONAL_ROLES = ["hotelPartner", "transportPartner", "rentalPartner", "guidePartner"];
const ALL_ROLES = ["user", ...PROFESSIONAL_ROLES, "admin"];

// Reference to a PRIVATE Cloudinary asset (never a public URL).
const privateAssetSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true },
    resourceType: { type: String, enum: ["image", "raw", "video"], default: "image" },
    deliveryType: { type: String, default: "authenticated" },
    format: String,
    bytes: Number,
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email address"],
    },
    password: { type: String, required: true, select: false },

    role: { type: String, enum: ALL_ROLES, default: "user", required: true },

    // Only meaningful for PROFESSIONAL_ROLES. NOTE: no schema default for approvalStatus —
    // the old default stamped every tourist as "pending", which polluted the admin queue
    // and let the seeder auto-approve tourists.
    professionalDetails: {
      panNumber: { type: String, trim: true },
      citizenshipDoc: { type: String },     // legacy public URL (pre-hardening records)
      officeImage: { type: String },        // legacy public URL
      businessRegImage: { type: String },   // legacy public URL
      documents: {
        citizenshipDoc: privateAssetSchema,
        officeImage: privateAssetSchema,
        businessRegImage: privateAssetSchema,
      },
      approvalStatus: { type: String, enum: ["pending", "approved", "rejected"] },
      rejectionReason: { type: String, maxlength: 500 },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      reviewedAt: Date,
    },

    isEmailVerified: { type: Boolean, default: false },

    // Email OTP — only a keyed hash is stored; counters are persistent (not IP based).
    otp: {
      codeHash: { type: String, select: false },
      expiresAt: { type: Date, select: false },
      attempts: { type: Number, default: 0, select: false },
      lastSentAt: { type: Date, select: false },
      sendCount: { type: Number, default: 0, select: false },
      sendWindowStart: { type: Date, select: false },
    },

    refreshTokens: {
      type: [
        {
          tokenHash: { type: String },
          createdAt: { type: Date, default: Date.now },
          expiresAt: { type: Date },
        },
      ],
      select: false,
    },

    passwordReset: {
      tokenHash: { type: String, select: false },
      expiresAt: { type: Date, select: false },
      requestedAt: { type: Date, select: false },
    },
    passwordChangedAt: { type: Date },

    loginFailures: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, "professionalDetails.approvalStatus": 1, createdAt: -1 });

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) this.passwordChangedAt = new Date();
  next();
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(String(candidate ?? ""), this.password);
};
userSchema.methods.isProfessional = function () {
  return PROFESSIONAL_ROLES.includes(this.role);
};

module.exports = mongoose.model("User", userSchema);
module.exports.PROFESSIONAL_ROLES = PROFESSIONAL_ROLES;
module.exports.ALL_ROLES = ALL_ROLES;
