const logger = require("../shared/utils/logger");
const bookings = require("../features/bookings/booking.service");

let timer;

/** Releases capacity held by unpaid bookings once their hold window has passed. Single-instance safe. */
function start({ everyMs = 2 * 60 * 1000 } = {}) {
  if (timer) return;
  const tick = async () => {
    try {
      const n = await bookings.expireUnpaidHolds();
      if (n) logger.info("Expired unpaid booking holds", { count: n });
    } catch (e) {
      logger.error("Booking expiry job failed", { error: e.message });
    }
  };
  timer = setInterval(tick, everyMs);
  timer.unref();
  tick();
}
function stop() { if (timer) { clearInterval(timer); timer = undefined; } }

module.exports = { start, stop };
