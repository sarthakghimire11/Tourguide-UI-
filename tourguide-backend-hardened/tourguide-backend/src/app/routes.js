const authRoutes        = require("../features/auth/auth.routes");
const userRoutes        = require("../features/users/user.routes");
const hotelRoutes       = require("../features/hotels/hotel.routes");
const transportRoutes   = require("../features/transport/transport.routes");
const rentalRoutes      = require("../features/rentals/rental.routes");
const guideRoutes       = require("../features/guides/guide.routes");
const bookingRoutes     = require("../features/bookings/booking.routes");
const itineraryRoutes   = require("../features/itineraries/itinerary.routes");
const paymentRoutes     = require("../features/payments/payment.routes");
const chatRoutes        = require("../features/chat/chat.routes");
const fieldReportRoutes = require("../features/field-reports/field-report.routes");
const liveReportRoutes   = require("../features/live-reports/live-report.routes");
const uploadSigningRoutes = require("../integrations/cloudinary/signing.routes");

module.exports = (app) => {
  app.use("/api/auth",         authRoutes);
  app.use("/api/users",        userRoutes);
  app.use("/api/hotels",       hotelRoutes);
  app.use("/api/transport",    transportRoutes);
  app.use("/api/rentals",      rentalRoutes);
  app.use("/api/guides",       guideRoutes);
  app.use("/api/bookings",     bookingRoutes);
  app.use("/api/itineraries",  itineraryRoutes);
  app.use("/api/payment",      paymentRoutes);
  app.use("/api/chat",         chatRoutes);
  app.use("/api/uploads",      uploadSigningRoutes);
  app.use("/api/field-reports",      fieldReportRoutes);
  app.use("/api/field-reports/live", liveReportRoutes);   // separate module, same URL prefix as before
};
