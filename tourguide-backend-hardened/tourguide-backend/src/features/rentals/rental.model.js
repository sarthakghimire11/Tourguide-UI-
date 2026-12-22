const mongoose = require("mongoose");

const rentalSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ["camera", "trekking-gear", "bike", "camping", "climbing", "clothing", "other"],
      required: true,
    },
    brand: { type: String, trim: true },
    condition: { type: String, enum: ["excellent", "good", "fair"], default: "good" },
    pricing: {
      perDay: { type: Number, required: true, min: 0 },
      deposit: { type: Number, default: 0 },
    },
    totalStock: { type: Number, required: true, min: 1 },
    availableStock: { type: Number, required: true, min: 0 },
    images: [String],                                 // Cloudinary URLs
    specifications: { type: Map, of: String },        // flexible key-value specs
    pickupLocation: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    averageRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
  },
  { timestamps: true }
);

rentalSchema.index({ category: 1, isActive: 1 });

module.exports = mongoose.model("Rental", rentalSchema);
