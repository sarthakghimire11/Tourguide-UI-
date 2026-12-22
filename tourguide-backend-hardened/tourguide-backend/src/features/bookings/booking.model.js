const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    serviceType: { type: String, enum: ["hotel", "transport", "rental", "guide"], required: true },
    service: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: "serviceModel" },
    serviceModel: { type: String, enum: ["Hotel", "Transport", "Rental", "Guide"], required: true },

    details: {
      // Hotel
      roomType: String,
      numberOfRooms: Number,
      checkIn: Date,
      checkOut: Date,
      guests: Number,
      // Transport
      scheduleId: mongoose.Schema.Types.ObjectId,
      travelDate: Date,
      returnDate: Date,
      tripType: { type: String, enum: ["one-way", "round-trip"] },
      numberOfSeats: Number,
      seatNumbers: [String],
      passengerName: String,
      passengerPhone: String,
      // Rental / Guide
      startDate: Date,
      endDate: Date,
      quantity: Number,
      numberOfDays: Number,
      groupSize: Number,
      itineraryNote: String,
    },

    totalAmount: { type: Number, required: true, min: 0 },

    status: { type: String, enum: ["pending", "confirmed", "cancelled", "completed"], default: "pending" },

    payment: {
      status: { type: String, enum: ["unpaid", "paid", "refunded"], default: "unpaid" },
      method: String,
      transactionId: String,          // latest attempt
      transactionIds: [String],       // every attempt (a user may pay an earlier attempt)
      gatewayRef: String,             // eSewa ref_id
      paidAt: Date,
      verifiedAt: Date,
      refund: {
        status: { type: String, enum: ["requested", "completed"] },
        requestedAt: Date,
        completedAt: Date,
        completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        reference: String,            // eSewa/manual refund reference verified by an admin
        note: String,
      },
    },

    // Capacity held in the availability ledger (see inventory.service.js)
    reservation: {
      key: String,
      days: [String],
      qty: Number,
      capacity: Number,
      released: { type: Boolean, default: false },
    },
    holdExpiresAt: Date,              // unpaid pending bookings release their capacity after this
    active: { type: Boolean, default: true },   // true while pending/confirmed (drives the duplicate guard)
    fingerprint: String,

    partnerNote: { type: String, maxlength: 500 },
    cancellationReason: { type: String, maxlength: 500 },
    cancelledAt: Date,
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    review: {
      rating: { type: Number, min: 1, max: 5 },
      comment: { type: String, maxlength: 1000 },
      reviewedAt: Date,
    },
  },
  { timestamps: true }
);

bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ user: 1, status: 1 });
bookingSchema.index({ service: 1, serviceType: 1, createdAt: -1 });
bookingSchema.index({ "payment.transactionIds": 1 });
bookingSchema.index({ status: 1, "payment.status": 1, holdExpiresAt: 1 });
bookingSchema.index({ serviceType: 1, status: 1, createdAt: -1 });
// Same user, same service, same details, still active ⇒ duplicate. Enforced atomically by MongoDB.
bookingSchema.index({ fingerprint: 1 }, { unique: true, partialFilterExpression: { active: true, fingerprint: { $type: "string" } } });

module.exports = mongoose.model("Booking", bookingSchema);
