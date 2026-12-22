const mongoose = require("mongoose");

// Reference to a PRIVATE Cloudinary asset (degree / certificate scans are never public).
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


const GUIDE_ROLES = [
  "trekking",
  "mountaineering",
  "hiking",
  "porter","videography","luggage-carrier",
  "tour-planner",
  "city-guide",
  "cultural-guide",
  "cycling",
  "moto-riding",
  "content-helper",
  "adventurous",
  "heritage-guide",
];

const degreeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },     // e.g. "+2", "BBLM", "Masters", "NATHM Trekking Guide License"
    institution: { type: String, trim: true },
    year: { type: Number },
  },
  { _id: false }
);

const experienceEntrySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },      // e.g. "Lead trekking guide"
    organization: { type: String, trim: true },                // e.g. "Himalayan Trekking Co."
    years: { type: Number, min: 0 },
    description: { type: String, trim: true },
  },
  { _id: false }
);

// A "post" is the guide sharing a place/trip they've taken tourists to —
// visible to tourists browsing the guide's profile ("View details").
const guidePostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    location: { type: String, trim: true },
    images: { type: [String], default: [] },                  // Cloudinary URLs
    createdAt: { type: Date, default: Date.now },
  }
);

const guideSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // ── Basic info ──────────────────────────────────────────────────────
    fullName: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, required: true },
    bio: { type: String, required: true, trim: true },            // short bio / tagline
    description: { type: String, required: true, trim: true },    // longer self-introduction
    profileImage: { type: String },                                // Cloudinary URL

    // ── Contact ─────────────────────────────────────────────────────────
    contactNumber: { type: String, trim: true },
    contactEmail: { type: String, trim: true },

    // ── Roles / specialities ──────────────────────────────────────────
    roles: {
      type: [String],
      enum: GUIDE_ROLES,
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: "Select at least one guiding role.",
      },
    },

    // ── Pricing ─────────────────────────────────────────────────────────
    pricingType: { type: String, enum: ["per-day", "package"], default: "per-day" },
    ratesPerDay: { type: Number, min: 0 },      
    packagePrice: { type: Number, min: 0 },      

    // ── Qualifications ──────────────────────────────────────────────────
    degrees: { type: [degreeSchema], default: [] },
    experienceEntries: { type: [experienceEntrySchema], default: [] },
    languages: { type: [String], default: [] },

    // Degree / certificate images — compulsory, admin reviews these before
    // the guide is shown as "verified" to tourists.
    // degreeImages = legacy PUBLIC urls from records created before the hardening (read-only).
    // degreeDocs   = new uploads, stored as private "authenticated" assets and served via short-lived signed URLs.
    degreeImages: { type: [String], default: [] },
    degreeDocs: {
      type: [privateAssetSchema],
      default: [],
      validate: {
        validator: function (v) { return (Array.isArray(v) && v.length > 0) || (this.degreeImages && this.degreeImages.length > 0); },
        message: "At least one degree/certificate image is required for verification.",
      },
    },
    isVerified: { type: Boolean, default: false },
    verificationNote: { type: String, trim: true },

   
    posts: { type: [guidePostSchema], default: [] },


    availability: {
      type: String,
      enum: ["available", "partially-available", "unavailable"],
      default: "available",
    },
    serviceAreas: [String], // e.g. ["Everest Region", "Annapurna"]
    isActive: { type: Boolean, default: true },
    averageRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },

    // Live field condition updates, posted by the guide (existing feature —
    // untouched so the "live reporting" tab keeps working).
    conditionUpdates: [
      {
        region: String,
        weather: String,
        roadCondition: String,
        trailCondition: String,
        typicalDuration: String,
        stations: [String],
        note: String,
        updatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

guideSchema.index({ roles: 1, isActive: 1 });
guideSchema.index({ owner: 1 });

guideSchema.pre("validate", function (next) {
  if (this.pricingType === "package" && !this.packagePrice) {
    return next(new Error("Package price is required when pricing type is 'package'."));
  }
  if (this.pricingType === "per-day" && !this.ratesPerDay) {
    return next(new Error("Per-day rate is required when pricing type is 'per-day'."));
  }
  if (!this.contactNumber && !this.contactEmail) {
    return next(new Error("Provide a contact number or contact email."));
  }
  next();
});

module.exports = mongoose.model("Guide", guideSchema);
module.exports.GUIDE_ROLES = GUIDE_ROLES;
