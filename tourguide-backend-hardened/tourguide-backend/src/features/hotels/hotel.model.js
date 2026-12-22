const mongoose = require("mongoose");

const roomTypeSchema = new mongoose.Schema({
  typeName:     { type: String, required: true, trim: true },  // "Deluxe Double", "Dorm Bed"
  category:     { type: String, enum: ["single","double","twin","triple","suite","dormitory","family"], default: "double" },
  singleBeds:   { type: Number, default: 0, min: 0 },
  doubleBeds:   { type: Number, default: 0, min: 0 },
  totalRooms:   { type: Number, required: true, min: 1 },      // rooms available of this type
  maxGuests:    { type: Number, required: true, min: 1 },
  pricePerNight:{ type: Number, required: true, min: 0 },
  amenities:    [String],                                       // room-level: AC, TV, balcony…
  images:       [String],                                       // Cloudinary URLs for this room type
});

const conditionUpdateSchema = new mongoose.Schema({
  weather:          String,
  roadCondition:    String,
  nearbyAttractions:[String],
  typicalTourDays:  Number,
  stations:         [String],
  note:             String,
  updatedAt:        { type: Date, default: Date.now },
});

const FEATURES = [
  "wifi","hot-water","attached-bathroom","shower","western-toilet",
  "heating","air-conditioning","tv","breakfast-included","parking",
  "laundry","room-service","restaurant","bar","mountain-view",
  "garden","elevator","generator","safe-box","tour-desk",
];

const hotelSchema = new mongoose.Schema(
  {
    owner:       { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name:        { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category:    { type: String, enum: ["hotel","guesthouse","teahouse","lodge","resort","homestay","hostel"], default: "hotel" },
    starRating:  { type: Number, min: 1, max: 5 },
    location: {
      district:    { type: String, required: true },
      address:     { type: String, required: true },
      coordinates: { lat: Number, lng: Number },
    },
    // Feature checklist
    features: [{ type: String, enum: FEATURES }],

    roomTypes: [roomTypeSchema],

    // Image categories
    coverImage:        { type: String },   // main thumbnail
    roomImages:        [String],           // room photos
    surroundingImages: [String],           // views / exterior
    areaImages:        [String],           // nearby area / attractions
    foodImages:        [String],           // breakfast / food photos
    images:            [String],           // legacy / general

    policies: {
      checkIn:      { type: String, default: "12:00" },
      checkOut:     { type: String, default: "11:00" },
      cancellation: { type: String },
    },
    contactPhone:  String,
    contactEmail:  String,
    conditionUpdates: [conditionUpdateSchema],
    isActive:      { type: Boolean, default: true },
    averageRating: { type: Number, default: 0 },
    totalReviews:  { type: Number, default: 0 },
  },
  { timestamps: true }
);

hotelSchema.index({ "location.district": 1, isActive: 1 });
module.exports = mongoose.model("Hotel", hotelSchema);
module.exports.FEATURES = FEATURES;
