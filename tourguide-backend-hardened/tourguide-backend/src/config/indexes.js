/**
 * Index management — NON-DESTRUCTIVE.
 *  - Builds every index declared on the schemas (mongoose `init()`), never drops anything
 *    (no syncIndexes), so existing data/collections are never touched.
 *  - Adds a few owner/partner lookup indexes with createIndex (idempotent).
 *  - A failure (e.g. a unique index vs. legacy duplicates) is logged and does NOT stop the server.
 */
const mongoose = require("mongoose");
const logger = require("../shared/utils/logger");

const EXTRA = [
  ["Hotel", { owner: 1, isActive: 1 }],
  ["Transport", { owner: 1, isActive: 1 }],
  ["Rental", { owner: 1, isActive: 1 }],
  ["Booking", { service: 1, "review.rating": 1 }],
  ["Conversation", { participants: 1, lastMessageAt: -1 }],
];

async function ensureIndexes() {
  // Make sure every model is registered before we init them.
  [
    "../features/users/user.model", "../features/hotels/hotel.model", "../features/transport/transport.model",
    "../features/rentals/rental.model", "../features/guides/guide.model", "../features/bookings/booking.model",
    "../features/bookings/inventory.model", "../features/chat/chat.model", "../features/itineraries/itinerary.model",
    "../features/field-reports/field-report.model", "../features/live-reports/live-report.model",
  ].forEach((m) => require(m));

  const results = await Promise.allSettled(Object.values(mongoose.models).map((m) => m.init()));
  results.forEach((r, i) => {
    if (r.status === "rejected") logger.warn("Index build problem", { model: Object.keys(mongoose.models)[i], error: r.reason?.message });
  });

  for (const [name, spec] of EXTRA) {
    try { await mongoose.models[name]?.collection.createIndex(spec, { background: true }); }
    catch (e) { logger.warn("Extra index failed", { model: name, error: e.message }); }
  }
  logger.info("Indexes ensured");
}

module.exports = { ensureIndexes };
