const Inventory = require("./inventory.model");

const isDup = (e) => e && (e.code === 11000 || e.code === 11001);

/** Atomically add `qty` to one day, only if `capacity` would not be exceeded. */
async function reserveDay(key, date, qty, capacity) {
  const attempt = () =>
    Inventory.updateOne(
      { key, date, booked: { $lte: capacity - qty } },
      { $inc: { booked: qty } },
      { upsert: true }
    );
  try {
    await attempt();
    return true;
  } catch (e) {
    if (!isDup(e)) throw e;
    // Duplicate key = either truly full, or two first-time upserts raced. Retry once to tell apart.
    try { await attempt(); return true; } catch (e2) { if (isDup(e2)) return false; throw e2; }
  }
}

/**
 * Reserve `qty` units on every day in `days`. All-or-nothing: on failure already-reserved days
 * are rolled back. Returns true if the whole range was reserved.
 */
async function reserve({ key, days, qty, capacity }) {
  if (!Number.isInteger(qty) || qty < 1 || !Number.isFinite(capacity) || qty > capacity) return false;
  const done = [];
  for (const d of days) {
    const ok = await reserveDay(key, d, qty, capacity);
    if (!ok) {
      await release({ key, days: done, qty });
      return false;
    }
    done.push(d);
  }
  return true;
}

async function release({ key, days, qty }) {
  for (const d of days) {
    await Inventory.updateOne({ key, date: d, booked: { $gte: qty } }, { $inc: { booked: -qty } });
  }
}

/** Remaining units for one day (for display / tests). */
async function remaining({ key, date, capacity }) {
  const doc = await Inventory.findOne({ key, date }).lean();
  return capacity - (doc?.booked || 0);
}

module.exports = { reserve, release, remaining };
