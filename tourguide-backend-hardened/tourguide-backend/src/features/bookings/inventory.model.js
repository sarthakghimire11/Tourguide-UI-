const mongoose = require("mongoose");

/**
 * Availability ledger: one document per (resource key, calendar day) counting units already
 * reserved. Reservations are made with a single conditional atomic update per day, so two
 * simultaneous bookings can never oversell capacity — no replica-set transaction required.
 *   key examples: "hotel:<id>:<roomTypeId>", "transport:<id>:<scheduleId>", "rental:<id>", "guide:<id>"
 */
const inventorySchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD (UTC calendar day)
    booked: { type: Number, required: true, default: 0, min: 0 },
  },
  { versionKey: false }
);
inventorySchema.index({ key: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Inventory", inventorySchema);
