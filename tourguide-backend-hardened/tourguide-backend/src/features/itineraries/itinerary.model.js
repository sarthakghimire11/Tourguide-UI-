const mongoose = require("mongoose");

const itineraryDaySchema = new mongoose.Schema({
  day: { type: Number, required: true },
  title: { type: String, required: true },
  description: String,
  altitude: String,                     // e.g. "3440m"
  distanceKm: Number,
  accommodation: String,
  meals: [{ type: String, enum: ["breakfast", "lunch", "dinner"] }],
  highlights: [String],
});

const itinerarySchema = new mongoose.Schema(
  {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    region: { type: String, required: true },
    type: {
      type: String,
      enum: ["trek", "tour", "mountaineering", "hike", "expedition"],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ["easy", "moderate", "challenging", "extreme"],
      required: true,
    },
    duration: { type: Number, required: true },       // days
    maxAltitude: String,
    startPoint: String,
    endPoint: String,
    bestSeason: [String],
    overview: { type: String, required: true },
    days: [itineraryDaySchema],
    coverImage: String,                               // Cloudinary URL
    isPublished: { type: Boolean, default: false },

    // Local real-time notes from partners (hotels/guides who know the terrain).
    localUpdates: [
      {
        note: { type: String, required: true },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        source: String,                               // "Hotel ABC, EBC", "Guide Ram B."
        updatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// Video content uploaded by admin (YouTube-style, stored on Cloudinary).
const contentSchema = new mongoose.Schema(
  {
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    description: String,
    category: {
      type: String,
      enum: ["itinerary-guide", "destination-highlight", "safety-tips", "gear-review", "cultural"],
      required: true,
    },
    region: String,
    videoUrl: { type: String, required: true },       // Cloudinary secure URL
    videoPublicId: String,                            // lets us delete the asset when content is removed
    thumbnailUrl: String,
    duration: Number,                                 // seconds
    tags: [String],
    views: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true }
);

itinerarySchema.index({ isPublished: 1, createdAt: -1 });
itinerarySchema.index({ region: 1, isPublished: 1 });
contentSchema.index({ isPublished: 1, views: -1 });

const Itinerary = mongoose.model("Itinerary", itinerarySchema);
const Content = mongoose.model("Content", contentSchema);

module.exports = { Itinerary, Content };
