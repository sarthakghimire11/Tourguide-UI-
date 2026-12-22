/**
 * lib/services.js — backward-compatible barrel export.
 *
 * The actual API implementations now live one-per-domain under
 * features/<domain>/api/<domain>.api.js (single source of truth, per the
 * feature-based architecture). This file re-exports them so every existing
 * page that does `import { hotelAPI } from '.../lib/services'` keeps
 * working unchanged — no import path had to be edited across the app.
 *
 * New code should import directly from the feature's api/ file instead.
 */
export { authAPI }                from "../features/auth/api/auth.api";
export { hotelAPI }               from "../features/hotels/api/hotel.api";
export { transportAPI }           from "../features/transport/api/transport.api";
export { rentalAPI }              from "../features/rentals/api/rental.api";
export { guideAPI }               from "../features/guides/api/guide.api";
export { bookingAPI }             from "../features/bookings/api/booking.api";
export { itineraryAPI, contentAPI } from "../features/itineraries/api/itinerary.api";
export { fieldReportAPI }         from "../features/field-reports/api/field-report.api";
export { liveReportAPI }          from "../features/live-reports/api/live-report.api";
export { adminAPI }               from "../features/admin/api/admin.api";
