const h = require("../helpers");
const test = require("node:test");
const assert = require("node:assert/strict");

let ctx, api, Hotel, Rental, Booking, Inventory, svc;
let partner, otherPartner, hotel, hotel2, tourists = [];

test.before(async () => {
  ctx = await h.startApp(); api = h.client(ctx.url);
  Hotel = require("../../src/features/hotels/hotel.model");
  Rental = require("../../src/features/rentals/rental.model");
  Booking = require("../../src/features/bookings/booking.model");
  Inventory = require("../../src/features/bookings/inventory.model");
  svc = require("../../src/features/bookings/booking.service");

  partner = await h.makeUser("hotelPartner");
  otherPartner = await h.makeUser("hotelPartner");
  const mk = (owner) => Hotel.create({
    owner: owner.user._id, name: "Test Lodge", description: "d", location: { district: "Kaski", address: "x" },
    roomTypes: [{ typeName: "Deluxe", totalRooms: 3, maxGuests: 2, pricePerNight: 1000 }],
  });
  hotel = await mk(partner); hotel2 = await mk(otherPartner);
  for (let i = 0; i < 8; i++) tourists.push(await h.loginAs(api, await h.makeUser("user")));
  partner.s = await h.loginAs(api, partner); otherPartner.s = await h.loginAs(api, otherPartner);
});
test.after(() => ctx.stop());

const body = (over = {}, d = {}) => ({
  serviceType: "hotel", serviceId: String(hotel._id),
  details: { roomType: "Deluxe", numberOfRooms: 1, guests: 2, checkIn: h.dayStr(20), checkOut: h.dayStr(22), ...d }, ...over,
});

test("request validation: bad/missing input is a 400, not a crash", async () => {
  const t = tourists[0].token;
  assert.equal((await api.post("/api/bookings", {}, { token: t })).status, 400);
  assert.equal((await api.post("/api/bookings", body({ serviceType: "spaceship" }), { token: t })).status, 400);
  assert.equal((await api.post("/api/bookings", body({ serviceId: "nope" }), { token: t })).status, 400);
  assert.equal((await api.post("/api/bookings", body({ details: "x" }), { token: t })).status, 400);
  assert.equal((await api.post("/api/bookings", body({}, { checkIn: "garbage" }), { token: t })).status, 400);
  assert.equal((await api.post("/api/bookings", body({}, { checkIn: h.dayStr(-3), checkOut: h.dayStr(2) }), { token: t })).status, 400); // past
  assert.equal((await api.post("/api/bookings", body({}, { checkOut: h.dayStr(20) }), { token: t })).status, 400);                        // 0 nights
  assert.equal((await api.post("/api/bookings", body({}, { numberOfRooms: 99 }), { token: t })).status, 400);
  assert.equal((await api.post("/api/bookings", body({}, { roomType: "Penthouse" }), { token: t })).status, 400);
  assert.equal((await api.post("/api/bookings", body({}, { guests: 9 }), { token: t })).status, 400);
  assert.equal((await api.post("/api/bookings", body())).status, 401);
  assert.equal((await api.post("/api/bookings", body(), { token: partner.s.token })).status, 403);   // partners can't book as tourists
});

test("price is computed on the server — client-supplied amounts are ignored", async () => {
  const r = await api.post("/api/bookings", { ...body({}, { checkIn: h.dayStr(40), checkOut: h.dayStr(43) }), totalAmount: 1, status: "confirmed", payment: { status: "paid" } }, { token: tourists[0].token });
  assert.equal(r.status, 201);
  assert.equal(r.body.data.totalAmount, 3000);          // 1000 × 3 nights × 1 room
  assert.equal(r.body.data.status, "pending");
  assert.equal(r.body.data.payment.status, "unpaid");
});

test("duplicate booking (same user, same details) is rejected", async () => {
  const b = body({}, { checkIn: h.dayStr(50), checkOut: h.dayStr(51) });
  assert.equal((await api.post("/api/bookings", b, { token: tourists[1].token })).status, 201);
  assert.equal((await api.post("/api/bookings", b, { token: tourists[1].token })).status, 409);
  const same = await Promise.all(Array.from({ length: 4 }, () => api.post("/api/bookings", body({}, { checkIn: h.dayStr(55), checkOut: h.dayStr(56) }), { token: tourists[2].token })));
  assert.equal(same.filter((r) => r.status === 201).length, 1);            // concurrent double-submit: one wins
});

test("no overselling under concurrency: 8 simultaneous requests for 3 rooms → exactly 3 succeed", async () => {
  const day = { checkIn: h.dayStr(70), checkOut: h.dayStr(71) };
  const rs = await Promise.all(tourists.map((t) => api.post("/api/bookings", body({}, day), { token: t.token })));
  assert.equal(rs.filter((r) => r.status === 201).length, 3, JSON.stringify(rs.map((r) => r.status)));
  assert.equal(rs.filter((r) => r.status === 409).length, 5);
  const inv = await Inventory.findOne({ key: new RegExp(`^hotel:${hotel._id}:`), date: day.checkIn });
  assert.equal(inv.booked, 3);
  assert.equal(await Booking.countDocuments({ service: hotel._id, "details.checkIn": new Date(day.checkIn + "T00:00:00Z"), active: true }), 3);
});

test("multi-room request that would exceed capacity is refused atomically (no partial hold)", async () => {
  const day = { checkIn: h.dayStr(80), checkOut: h.dayStr(82) };
  assert.equal((await api.post("/api/bookings", body({}, { ...day, numberOfRooms: 2 }), { token: tourists[0].token })).status, 201);
  const r = await api.post("/api/bookings", body({}, { ...day, numberOfRooms: 2 }), { token: tourists[1].token });
  assert.equal(r.status, 409);
  const invs = await Inventory.find({ key: new RegExp(`^hotel:${hotel._id}:`), date: { $in: [day.checkIn, h.dayStr(81)] } });
  assert.ok(invs.every((i) => i.booked === 2), "failed request leaked held rooms");
});

test("cancelling releases capacity; only the booking's owner may cancel", async () => {
  const day = { checkIn: h.dayStr(90), checkOut: h.dayStr(91) };
  const made = [];
  for (let i = 0; i < 3; i++) made.push(await api.post("/api/bookings", body({}, day), { token: tourists[i].token }));
  assert.ok(made.every((m) => m.status === 201));
  assert.equal((await api.post("/api/bookings", body({}, day), { token: tourists[3].token })).status, 409);   // full
  const id = made[0].body.data._id;
  assert.equal((await api.patch(`/api/bookings/${id}/cancel`, {}, { token: tourists[5].token })).status, 403); // not theirs
  assert.equal((await api.patch(`/api/bookings/${id}/cancel`, {}, { token: tourists[0].token })).status, 200);
  assert.equal((await api.patch(`/api/bookings/${id}/cancel`, {}, { token: tourists[0].token })).status, 409); // already cancelled
  assert.equal((await api.post("/api/bookings", body({}, day), { token: tourists[3].token })).status, 201);    // room freed
  const inv = await Inventory.findOne({ key: new RegExp(`^hotel:${hotel._id}:`), date: day.checkIn });
  assert.equal(inv.booked, 3);                                                                                   // no double-release
});

test("only the owning partner (or admin) can change status; transitions are guarded", async () => {
  const b = await api.post("/api/bookings", body({}, { checkIn: h.dayStr(100), checkOut: h.dayStr(101) }), { token: tourists[4].token });
  const id = b.body.data._id;
  const st = (tok, status) => api.patch(`/api/bookings/${id}/status`, { status }, { token: tok });

  assert.equal((await st(tourists[4].token, "confirmed")).status, 403);       // tourist
  assert.equal((await st(otherPartner.s.token, "confirmed")).status, 403);    // partner of ANOTHER hotel
  assert.equal((await api.patch(`/api/bookings/${id}/status`, { status: "bogus" }, { token: partner.s.token })).status, 400);
  assert.equal((await st(partner.s.token, "completed")).status, 409);         // pending → completed not allowed
  assert.equal((await st(partner.s.token, "confirmed")).status, 200);
  assert.equal((await st(partner.s.token, "completed")).status, 409);         // not paid yet
  await Booking.updateOne({ _id: id }, { "payment.status": "paid" });
  assert.equal((await st(partner.s.token, "completed")).status, 200);
  assert.equal((await st(partner.s.token, "cancelled")).status, 409);         // terminal state

  // unapproved partner
  const pending = await h.makeUser("hotelPartner", { professionalDetails: { panNumber: "1", approvalStatus: "pending" } });
  const ps = await h.loginAs(api, pending);
  assert.equal((await api.patch(`/api/bookings/${id}/status`, { status: "confirmed" }, { token: ps.token })).status, 403);
});

test("cancelling a PAID booking flags a refund REQUEST — it is never auto-marked refunded", async () => {
  const b = await api.post("/api/bookings", body({}, { checkIn: h.dayStr(110), checkOut: h.dayStr(111) }), { token: tourists[6].token });
  const id = b.body.data._id;
  await Booking.updateOne({ _id: id }, { status: "confirmed", "payment.status": "paid" });
  const c = await api.patch(`/api/bookings/${id}/cancel`, {}, { token: tourists[6].token });
  assert.equal(c.status, 200);
  const doc = await Booking.findById(id);
  assert.equal(doc.payment.status, "paid");
  assert.equal(doc.payment.refund.status, "requested");
});

test("booking visibility: owner/admin/owning-partner only; lists are paginated and bounded", async () => {
  const b = await api.post("/api/bookings", body({}, { checkIn: h.dayStr(120), checkOut: h.dayStr(121) }), { token: tourists[7].token });
  const id = b.body.data._id;
  assert.equal((await api.get(`/api/bookings/${id}`, { token: tourists[7].token })).status, 200);
  assert.equal((await api.get(`/api/bookings/${id}`, { token: tourists[0].token })).status, 403);
  assert.equal((await api.get(`/api/bookings/${id}`, { token: partner.s.token })).status, 200);
  assert.equal((await api.get(`/api/bookings/${id}`, { token: otherPartner.s.token })).status, 403);
  assert.equal((await api.get(`/api/bookings/${id}`, { token: "garbage" })).status, 401);

  for (let i = 0; i < 3; i++) await api.post("/api/bookings", body({}, { checkIn: h.dayStr(130 + i * 2), checkOut: h.dayStr(131 + i * 2) }), { token: tourists[7].token });
  const p1 = await api.get("/api/bookings/my?limit=2&page=1", { token: tourists[7].token });
  assert.equal(p1.body.data.length, 2);
  assert.ok(p1.body.pagination.total >= 4);
  const p2 = await api.get("/api/bookings/my?limit=2&page=2", { token: tourists[7].token });
  assert.notEqual(p1.body.data[0]._id, p2.body.data[0]._id);          // skip actually works
  const huge = await api.get("/api/bookings/my?limit=99999", { token: tourists[7].token });
  assert.ok(huge.body.pagination.limit <= 100);
  const incoming = await api.get("/api/bookings/partner/incoming", { token: partner.s.token });
  assert.equal(incoming.status, 200);
  assert.ok(incoming.body.data.every((x) => String(x.service?._id || x.service) === String(hotel._id)), "partner saw another partner's bookings");
});

test("unpaid holds expire: capacity is released and the booking is cancelled", async () => {
  const day = { checkIn: h.dayStr(140), checkOut: h.dayStr(141) };
  const r = await api.post("/api/bookings", body({}, { ...day, numberOfRooms: 3 }), { token: tourists[0].token });
  assert.equal(r.status, 201);
  assert.equal((await api.post("/api/bookings", body({}, day), { token: tourists[1].token })).status, 409);
  await Booking.updateOne({ _id: r.body.data._id }, { holdExpiresAt: new Date(Date.now() - 1000) });
  assert.ok((await svc.expireUnpaidHolds()) >= 1);
  assert.equal((await Booking.findById(r.body.data._id)).status, "cancelled");
  assert.equal((await api.post("/api/bookings", body({}, day), { token: tourists[1].token })).status, 201);
  assert.equal(await svc.expireUnpaidHolds(), 0);                       // idempotent
});

test("rental stock is also protected from overselling", async () => {
  const owner = await h.makeUser("rentalPartner");
  const item = await Rental.create({ owner: owner.user._id, name: "Tent", description: "d", category: "camping", pricing: { perDay: 100, deposit: 50 }, totalStock: 2, availableStock: 2, pickupLocation: "KTM" });
  const mk = (t) => api.post("/api/bookings", { serviceType: "rental", serviceId: String(item._id), details: { startDate: h.dayStr(30), endDate: h.dayStr(32), quantity: 1 } }, { token: t.token });
  const rs = await Promise.all(tourists.slice(0, 5).map(mk));
  assert.equal(rs.filter((r) => r.status === 201).length, 2);
  assert.equal(rs.find((r) => r.status === 201).body.data.totalAmount, 100 * 1 * 2 + 50);
});
