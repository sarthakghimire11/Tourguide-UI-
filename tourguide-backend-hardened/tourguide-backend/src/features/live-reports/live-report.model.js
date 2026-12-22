const mongoose = require("mongoose");

const LIVE_REPORT_KEYWORDS = [
  "weather","seasonal","accidental","road_conditions","accommodation",
  "cultural","natural","rescue","health","awareness","promotional","other",
];

const LIVE_REPORT_DEPARTMENTS = [
  "hotel","bus_partner","guide","governmental",
  "local_body","organisational","media_team","other",
];

const liveReportSchema = new mongoose.Schema(
  {
    reportedBy:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    partnerType: {
      type: String,
      enum: ["hotelPartner","transportPartner","guidePartner","rentalPartner","admin"],
    },

    title: { type: String, required: true, trim: true, maxlength: 150 },

    issueDate:      { type: Date, required: true },
    effectiveUntil: { type: Date, required: true },
    department:     { type: String, enum: LIVE_REPORT_DEPARTMENTS },
    reporterName:   { type: String, required: true, trim: true, maxlength: 100 },

    location: {
      name:     { type: String, required: true },
      landmark: { type: String, trim: true },
    },

    sections: {
      type: [{
        keyword:     { type: String, enum: LIVE_REPORT_KEYWORDS, required: true },
        description: { type: String, trim: true, maxlength: 2000, required: true },
      }],
      required: true,
      validate: v => Array.isArray(v) && v.length > 0,
    },

    images: [{ type: String }],
    source: { type: String, trim: true, maxlength: 500 },

    status: {
      type: String,
      enum: ["pending","published","takendown"],
      default: "pending",
    },
    publishedAt:  { type: Date },
    takenDownAt:  { type: Date },
    lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    lastEditedAt: { type: Date },
  },
  { timestamps: true, collection: "fieldreports" }   // ← shared collection, see note above
);

liveReportSchema.index({ status: 1, issueDate: -1 });
liveReportSchema.index({ "sections.keyword": 1 });

module.exports = mongoose.model("LiveReport", liveReportSchema);
module.exports.LIVE_REPORT_KEYWORDS    = LIVE_REPORT_KEYWORDS;
module.exports.LIVE_REPORT_DEPARTMENTS = LIVE_REPORT_DEPARTMENTS;
