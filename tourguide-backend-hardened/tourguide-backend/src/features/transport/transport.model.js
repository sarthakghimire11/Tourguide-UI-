const mongoose = require("mongoose");

const scheduleSchema = new mongoose.Schema({
  label:          { type: String },                  
  departureTime:  { type: String, required: true },  
  arrivalTime:    { type: String, required: true },  
  estimatedHours: { type: Number },                  
  days: [{
    type: String,
    enum: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],
  }],
  totalSeats:     { type: Number, required: true, min: 1 },
  availableSeats: { type: Number, required: true, min: 0 },
  // Pricing tiers
  priceOneWay:    { type: Number, required: true, min: 0 },
  priceRoundTrip: { type: Number, default: 0 },       // 0 = not offered
});

const conditionUpdateSchema = new mongoose.Schema({
  roadCondition:  String,
  weather:        String,
  estimatedDelay: String,
  alternateRoute: String,
  note:           String,
  updatedAt: { type: Date, default: Date.now },
});

const TRANSPORT_FEATURES = [
  "ac","wifi","usb-charging","reclining-seats","restroom","tv-screen",
  "drinking-water","blanket","luggage-space","wheelchair-accessible",
];

const transportSchema = new mongoose.Schema(
  {
    owner:              { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type:               { type: String, enum: ["bus","jeep","van","car","helicopter","microbus"], required: true },
    vehicleName:        { type: String, required: true, trim: true },
    registrationNumber: { type: String, required: true, trim: true },
    totalCapacity:      { type: Number, required: true },
    route: {
      from:        { type: String, required: true },
      to:          { type: String, required: true },
      viaStops:    [String],
      distanceKm:  Number,
      durationHrs: Number,
    },
    supportsRoundTrip: { type: Boolean, default: true },
    schedules:    [scheduleSchema],
    features:     [{ type: String, enum: TRANSPORT_FEATURES }],
    images:       [String],
    conditionUpdates: [conditionUpdateSchema],
    isActive:      { type: Boolean, default: true },
    averageRating: { type: Number, default: 0 },
    totalReviews:  { type: Number, default: 0 },
  },
  { timestamps: true }
);

transportSchema.index({ "route.from": 1, "route.to": 1, isActive: 1 });
module.exports = mongoose.model("Transport", transportSchema);
module.exports.TRANSPORT_FEATURES = TRANSPORT_FEATURES;
