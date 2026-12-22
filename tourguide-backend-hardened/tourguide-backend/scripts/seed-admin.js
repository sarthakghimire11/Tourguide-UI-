/**
 * TourGuide UI — SAFE, repeatable admin seeder.
 *
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='Strong#Pass1' MONGO_URI=... npm run seed
 *
 * Guarantees:
 *   • Creates the admin ONLY if that e-mail doesn't exist. An existing account is NEVER modified
 *     (no password reset, no role change) — re-running is a harmless no-op.
 *   • NEVER approves professionals (approval stays a deliberate admin action in the UI).
 *   • NEVER prints the password or the connection string.
 *   • Requires explicit credentials in every environment (no default password).
 */
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../src/features/users/user.model");

const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || "");
const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,128}$/;

async function main() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("ADMIN_EMAIL must be set to a valid e-mail address.");
  if (!STRONG.test(password)) {
    throw new Error("ADMIN_PASSWORD must be 10+ characters with upper/lower case, a number and a symbol.");
  }

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });

  const existing = await User.findOne({ email }).select("_id role");
  if (existing) {
    console.log(`An account with that e-mail already exists (role: ${existing.role}). Nothing was changed.`);
  } else {
    await new User({
      firstName: "Super", lastName: "Admin", email, password,   // hashed by the model's pre-save hook
      role: "admin", isEmailVerified: true, isActive: true,
    }).save();
    console.log(`Admin account created for ${email}.`);
  }
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err.message);   // message only — never the URI / password
  try { await mongoose.disconnect(); } catch { /* ignore */ }
  process.exit(1);
});
