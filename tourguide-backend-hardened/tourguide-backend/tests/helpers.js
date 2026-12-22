/**
 * Test harness. Each test FILE runs in its own process (node --test), so env is set before any app code loads.
 * Uses a REAL MongoDB (TEST_MONGO_URI, default local) in a throwaway database that is dropped afterwards.
 * Never point TEST_MONGO_URI at a production database.
 */
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test_access_secret_test_access_secret_000";
process.env.JWT_REFRESH_SECRET = "test_refresh_secret_test_refresh_secret_11";
process.env.EMAIL_PROVIDER = "memory";
process.env.ESEWA_MODE = "sandbox";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.BACKEND_URL = "http://localhost:5000";
process.env.CLOUDINARY_CLOUD_NAME = "testcloud";
process.env.CLOUDINARY_API_KEY = "123456789012345";
process.env.CLOUDINARY_API_SECRET = "test_cloudinary_secret_value";
const base = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27555";
if (/mongodb\+srv:|mongodb\.net/i.test(base)) throw new Error("Refusing to run tests against a hosted database.");
process.env.MONGO_URI = `${base.replace(/\/$/, "")}/tg_test_${process.pid}_${Date.now()}`;

const http = require("http");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

async function startApp({ socket = false } = {}) {
  const app = require("../src/app/app");
  const connectDB = require("../src/config/database");
  const { ensureIndexes } = require("../src/config/indexes");
  await connectDB();
  await ensureIndexes();
  const server = http.createServer(app);
  let io;
  if (socket) {
    io = new Server(server, { cors: { origin: true } });
    require("../src/app/socket")(io);
    app.set("io", io);
  }
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    app, url, io, server,
    async stop() {
      io?.close();
      if (server.listening) await new Promise((r) => server.close(r));
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    },
  };
}

function client(url) {
  const call = async (method, path, { body, token, cookie, headers = {} } = {}) => {
    const h = { ...headers };
    if (body !== undefined) h["Content-Type"] = "application/json";
    if (token) h.Authorization = `Bearer ${token}`;
    if (cookie) h.Cookie = cookie;
    const res = await fetch(url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: "manual" });
    let json; try { json = await res.json(); } catch { json = undefined; }
    const setCookie = res.headers.getSetCookie?.() || [];
    return { status: res.status, body: json, headers: res.headers, setCookie, location: res.headers.get("location") };
  };
  return {
    get: (p, o) => call("GET", p, o), post: (p, body, o) => call("POST", p, { ...o, body }),
    patch: (p, body, o) => call("PATCH", p, { ...o, body }), put: (p, body, o) => call("PUT", p, { ...o, body }),
    del: (p, o) => call("DELETE", p, o),
  };
}

let n = 0;
const uniq = (p = "u") => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;
const PASSWORD = "Str0ng#Passw0rd";

async function makeUser(role = "user", extra = {}) {
  const User = require("../src/features/users/user.model");
  const email = `${uniq(role)}@example.com`.toLowerCase();
  const doc = { firstName: "Test", lastName: role, email, password: PASSWORD, role, isEmailVerified: true, ...extra };
  if (["hotelPartner", "transportPartner", "rentalPartner", "guidePartner"].includes(role) && !extra.professionalDetails) {
    doc.professionalDetails = { panNumber: "123", approvalStatus: "approved" };
  }
  const user = await User.create(doc);
  return { user, email, password: PASSWORD };
}

async function loginAs(api, who) {
  const r = await api.post("/api/auth/login", { email: who.email, password: who.password });
  if (r.status !== 200) throw new Error(`login failed ${r.status} ${JSON.stringify(r.body)}`);
  return { token: r.body.data.accessToken, user: r.body.data.user, cookie: r.setCookie.map((c) => c.split(";")[0]).join("; ") };
}

const dayStr = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

module.exports = { startApp, client, makeUser, loginAs, uniq, PASSWORD, dayStr, mongoose };
