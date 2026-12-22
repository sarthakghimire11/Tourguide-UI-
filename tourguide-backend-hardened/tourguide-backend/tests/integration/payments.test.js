/**
 * eSewa is NOT reachable from CI/sandbox: the gateway's status endpoint is MOCKED (axios.get stub).
 * These tests prove OUR logic (signature check, server-side verification, idempotency, amount match,
 * refund evidence). They do not prove integration with the live eSewa sandbox.
 */
const h = require("../helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const axios = require("axios");
const mail = require("../../src/integrations/email/providers/memory");

let ctx, api, Hotel, Booking, hotel, owner, tourist, admin, remoteReply, remoteCalls = [];
const config = () => require("../../src/config/env");

const encodeCallback = (o) => {
  const d = { transaction_code: "000ABC", status: "COMPLETE", total_amount: "2000.0", transaction_uuid: "x", product_code: "EPAYTEST",
    signed_field_names: "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names", ...o };
  const msg = d.signed_field_names.split(",").map((n) => `${n}=${d[n]}`).join(",");
  d.signature = o.signature || crypto.createHmac("sha256", config().ESEWA_SECRET_KEY).update(msg).digest("base64");
  return Buffer.from(JSON.stringify(d)).toString("base64");
};

test.before(async () => {
  ctx = await h.startApp(); api = h.client(ctx.url);
  Hotel = require("../../src/features/hotels/hotel.model"); Booking = require("../../src/features/bookings/booking.model");
  owner = await h.makeUser("hotelPartner");
  hotel = await Hotel.create({ owner: owner.user._id, name: "L", description: "d", location: { district: "K", address: "a" }, roomTypes: [{ typeName: "D", totalRooms: 5, maxGuests: 2, pricePerNight: 1000 }] });
  tourist = await h.loginAs(api, await h.makeUser("user"));
  admin = await h.loginAs(api, await h.makeUser("admin"));
  axios.get = async (url, opts) => { remoteCalls.push({ url, params: opts.params }); return { data: remoteReply(opts.params) }; };
});
test.after(() => ctx.stop());
test.beforeEach(() => { remoteCalls = []; remoteReply = (p) => ({ status: "COMPLETE", ref_id: "REF123", total_amount: p.total_amount, transaction_uuid: p.transaction_uuid, product_code: p.product_code }); });

let day = 200;
const newBooking = async (tok = tourist.token) => {
  const r = await api.post("/api/bookings", { serviceType: "hotel", serviceId: String(hotel._id), details: { roomType: "D", numberOfRooms: 1, guests: 1, checkIn: h.dayStr(day), checkOut: h.dayStr(day + 2) } }, { token: tok });
  day += 5; assert.equal(r.status, 201); return r.body.data;
};
const initiate = async (bookingId, tok = tourist.token) => api.post("/api/payment/initiate", { bookingId }, { token: tok });
const callback = (data) => api.get(`/api/payment/esewa/success?data=${encodeURIComponent(data)}`);

test("initiate: sandbox form, server-computed amount, signed, no secret leaked; only the owner may pay", async () => {
  const b = await newBooking();
  const r = await initiate(b._id);
  assert.equal(r.status, 200);
  assert.match(r.body.data.esewaUrl, /rc-epay\.esewa\.com\.np/);
  assert.equal(r.body.data.fields.total_amount, 2000);
  assert.ok(r.body.data.fields.signature);
  assert.ok(!JSON.stringify(r.body).includes(config().ESEWA_SECRET_KEY));
  assert.equal((await initiate(b._id, admin.token)).status, 403);                     // wrong role
  const other = await h.loginAs(api, await h.makeUser("user"));
  assert.equal((await initiate(b._id, other.token)).status, 404);                     // someone else's booking
  assert.equal((await api.post("/api/payment/initiate", { bookingId: "bad" }, { token: tourist.token })).status, 400);
});

test("genuine callback verified with the gateway → paid + confirmed; replay is idempotent", async () => {
  const b = await newBooking();
  const uuid = (await initiate(b._id)).body.data.fields.transaction_uuid;
  const sent = mail.sent.length;
  const r = await callback(encodeCallback({ transaction_uuid: uuid }));
  assert.equal(r.status, 302);
  assert.match(r.location, /\/payment\/success\?bookingId=/);
  assert.equal(remoteCalls.length, 1);                                                // verified server-side
  assert.equal(remoteCalls[0].params.transaction_uuid, uuid);
  const doc = await Booking.findById(b._id);
  assert.equal(doc.payment.status, "paid"); assert.equal(doc.status, "confirmed"); assert.equal(doc.payment.gatewayRef, "REF123");
  const paidAt = doc.payment.paidAt.getTime();
  await new Promise((r2) => setTimeout(r2, 100));
  const again = await callback(encodeCallback({ transaction_uuid: uuid }));
  assert.match(again.location, /success/);
  const doc2 = await Booking.findById(b._id);
  assert.equal(doc2.payment.paidAt.getTime(), paidAt);                                // not re-processed
  const concurrent = await Promise.all(Array.from({ length: 4 }, () => callback(encodeCallback({ transaction_uuid: uuid }))));
  assert.ok(concurrent.every((c) => /success/.test(c.location)));
  assert.equal(mail.sent.length - sent <= 1, true);                                    // at most one confirmation e-mail
});

test("tampered / unsigned / malformed callbacks are rejected and change nothing", async () => {
  const b = await newBooking();
  const uuid = (await initiate(b._id)).body.data.fields.transaction_uuid;
  const bad = [
    encodeCallback({ transaction_uuid: uuid, total_amount: "1.0", signature: "AAAA" }),
    Buffer.from(JSON.stringify({ transaction_uuid: uuid, status: "COMPLETE", total_amount: "2000.0" })).toString("base64"),
    "###", "",
  ];
  for (const d of bad) { const r = await callback(d); assert.match(r.location, /payment\/failure/); }
  assert.equal((await Booking.findById(b._id)).payment.status, "unpaid");
  assert.equal(remoteCalls.length, 0);
});

test("a validly-signed callback is still rejected if eSewa itself does not say COMPLETE", async () => {
  const b = await newBooking();
  const uuid = (await initiate(b._id)).body.data.fields.transaction_uuid;
  remoteReply = (p) => ({ status: "PENDING", transaction_uuid: p.transaction_uuid });
  assert.match((await callback(encodeCallback({ transaction_uuid: uuid }))).location, /not_complete/);
  assert.equal((await Booking.findById(b._id)).payment.status, "unpaid");
  axios.get = async () => { throw new Error("ECONNRESET"); };
  assert.match((await callback(encodeCallback({ transaction_uuid: uuid }))).location, /server_error/);
  axios.get = async (url, opts) => { remoteCalls.push({ url, params: opts.params }); return { data: remoteReply(opts.params) }; };
  assert.equal((await Booking.findById(b._id)).payment.status, "unpaid");
});

test("amount mismatch between callback and booking is refused", async () => {
  const b = await newBooking();
  const uuid = (await initiate(b._id)).body.data.fields.transaction_uuid;
  const r = await callback(encodeCallback({ transaction_uuid: uuid, total_amount: "10.0" }));
  assert.match(r.location, /amount_mismatch/);
  assert.equal((await Booking.findById(b._id)).payment.status, "unpaid");
});

test("the failure redirect never changes booking state (it is not proof of anything)", async () => {
  const b = await newBooking();
  const uuid = (await initiate(b._id)).body.data.fields.transaction_uuid;
  await callback(encodeCallback({ transaction_uuid: uuid }));
  const r = await api.get(`/api/payment/esewa/failure?transaction_uuid=${uuid}`);
  assert.match(r.location, /payment\/failure/);
  assert.equal((await Booking.findById(b._id)).payment.status, "paid");
});

test("paying after the hold expired revives the booking when capacity is still free", async () => {
  const b = await newBooking();
  const uuid = (await initiate(b._id)).body.data.fields.transaction_uuid;
  await Booking.updateOne({ _id: b._id }, { holdExpiresAt: new Date(Date.now() - 1000) });
  await require("../../src/features/bookings/booking.service").expireUnpaidHolds();
  assert.equal((await Booking.findById(b._id)).status, "cancelled");
  assert.match((await callback(encodeCallback({ transaction_uuid: uuid }))).location, /success/);
  const d = await Booking.findById(b._id);
  assert.equal(d.status, "confirmed"); assert.equal(d.payment.status, "paid"); assert.equal(d.active, true);
});

test("money taken for a booking that can't be honoured → refund REQUESTED, booking stays cancelled", async () => {
  const b = await newBooking();
  const uuid = (await initiate(b._id)).body.data.fields.transaction_uuid;
  await Booking.updateOne({ _id: b._id }, { status: "cancelled", active: false, "reservation.released": true });
  await require("../../src/features/bookings/inventory.service").release({ key: (await Booking.findById(b._id)).reservation.key, days: (await Booking.findById(b._id)).reservation.days, qty: 1 }).catch(() => {});
  // make the revive impossible by filling the capacity
  const Inventory = require("../../src/features/bookings/inventory.model");
  await Inventory.updateMany({ key: (await Booking.findById(b._id)).reservation.key }, { $set: { booked: 5 } });
  const r = await callback(encodeCallback({ transaction_uuid: uuid }));
  assert.match(r.location, /booking_cancelled/);
  const d = await Booking.findById(b._id);
  assert.equal(d.status, "cancelled"); assert.equal(d.payment.refund.status, "requested");
});

test("refunds: admin-only, need evidence (reference), only for paid+cancelled+requested bookings", async () => {
  const b = await newBooking();
  const uuid = (await initiate(b._id)).body.data.fields.transaction_uuid;
  await callback(encodeCallback({ transaction_uuid: uuid }));
  const url = `/api/payment/refund/${b._id}`;
  assert.equal((await api.patch(url, { reference: "R1" }, { token: tourist.token })).status, 403);
  assert.equal((await api.patch(url, { reference: "R1" }, { token: admin.token })).status, 409);   // not cancelled → nothing to refund
  await api.patch(`/api/bookings/${b._id}/cancel`, {}, { token: tourist.token });
  assert.equal((await Booking.findById(b._id)).payment.status, "paid");                              // cancel alone ≠ refunded
  assert.equal((await api.patch(url, {}, { token: admin.token })).status, 400);                      // no reference
  const pending = await api.get("/api/payment/refunds/pending", { token: admin.token });
  assert.ok(pending.body.data.some((x) => String(x._id) === String(b._id)));
  assert.equal((await api.patch(url, { reference: "ESEWA-REFUND-77" }, { token: admin.token })).status, 200);
  const d = await Booking.findById(b._id);
  assert.equal(d.payment.status, "refunded"); assert.equal(d.payment.refund.reference, "ESEWA-REFUND-77");
  assert.equal((await api.patch(url, { reference: "AGAIN" }, { token: admin.token })).status, 409); // not repeatable
});

test("ESEWA_MODE (not NODE_ENV) selects the gateway; live mode demands real credentials", () => {
  const { spawnSync } = require("child_process");
  const run = (env) => spawnSync(process.execPath, ["-e", `
    const c=require('./src/config/env'); const e=require('./src/integrations/payments/esewa/esewa');
    console.log(JSON.stringify({problems:c.validate().filter(p=>/ESEWA/i.test(p)), url:e.buildEsewaPayload({amount:1,transactionUUID:'a',successUrl:'s',failureUrl:'f'}).esewaUrl}));`],
    { cwd: process.cwd(), env: { PATH: process.env.PATH, ...env }, encoding: "utf8" });
  const base = { MONGO_URI: "mongodb://x", JWT_ACCESS_SECRET: "a".repeat(40), JWT_REFRESH_SECRET: "b".repeat(40) };
  const prodSandbox = JSON.parse(run({ ...base, NODE_ENV: "production", ESEWA_MODE: "sandbox" }).stdout);
  assert.match(prodSandbox.url, /rc-epay/);                                                       // production NODE_ENV, still sandbox
  const live = JSON.parse(run({ ...base, NODE_ENV: "production", ESEWA_MODE: "live" }).stdout);
  assert.match(live.url, /^https:\/\/epay\.esewa\.com\.np/);
  assert.ok(live.problems.length >= 1);                                                           // no live creds → config error
  const dflt = JSON.parse(run({ ...base, NODE_ENV: "production" }).stdout);
  assert.match(dflt.url, /rc-epay/);                                                              // default = sandbox
});
