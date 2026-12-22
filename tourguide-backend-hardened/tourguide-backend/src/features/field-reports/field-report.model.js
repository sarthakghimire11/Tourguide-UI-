const mongoose = require("mongoose"); 
const fieldReportSchema = new mongoose.Schema(
  {
    reportedBy:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    partnerType: {
      type: String,
      enum: ["hotelPartner","transportPartner","guidePartner","rentalPartner","admin"],
    },

    title: { type: String, required: true, trim: true, maxlength: 150 },

    type: {
      type: String,
      required: true,
      enum: [
        "weather","road","accident","trail","hotel_availability",
        "cultural_event","trek_junction","emergency","general",
      ],
    },
    severity: {
      type: String,
      enum: ["info","low","medium","high","critical"],
      default: "info",
    },
    description: { type: String, trim: true, maxlength: 1000 },
    affectedRegions:     [String],
    affectedItineraries: [{ type: mongoose.Schema.Types.ObjectId, ref: "Itinerary" }],
    imageUrl:   { type: String },
    isVerified: { type: Boolean, default: false },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    verifiedAt: { type: Date },
    expiresAt:  { type: Date },
    isActive:   { type: Boolean, default: true },

    location: {
      name:        { type: String, required: true },
      district:    { type: String },
      altitude:    { type: String },
      coordinates: { lat: Number, lng: Number },
    },
  },
  { timestamps: true, collection: "fieldreports" }
);

fieldReportSchema.index({ affectedRegions: 1, isActive: 1 });
fieldReportSchema.index({ affectedItineraries: 1, isActive: 1 });
fieldReportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("FieldReport", fieldReportSchema);
