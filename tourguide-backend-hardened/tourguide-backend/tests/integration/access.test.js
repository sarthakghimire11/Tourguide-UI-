const h = require("../helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("child_process");

let ctx, api, User, Guide, Hotel;
let admin, tourist;

test.before(async () => {
  ctx = await h.startApp(); api = h.client(ctx.url);
  User = require("../../src/features/users/user.model"); Guide = require("../../src/features/guides/guide.model"); Hotel = require("../../src/features/hotels/hotel.model");
  admin = await h.loginAs(api, await h.makeUser("admin"));
  tourist = await h.loginAs(api, await h.makeUser("user"));
});
test.after(() => ctx.stop());

const doc = (id) => ({ publicId: `tourguide/private/professional-docs/${id}`, resourceType: "image", deliveryType: "authenticated", format: "jpg" });

test("role guard: anonymous → 401, tourist → 403 on admin endpoints", async () => {
  for (const p of ["/api/users/admin/pending-professionals", "/api/users/admin/professionals", "/api/bookings/admin/all", "/api/guides/admin/all", "/api/itineraries/admin/all", "/api/payment/refunds/pending", "/api/field-reports/live/admin/all"]) {
    assert.equal((await api.get(p)).status, 401, p);
    assert.equal((await api.get(p, { token: tourist.token })).status, 403, p);
  }
});

test("pending-professional queue contains ONLY professionals (tourists never appear)", async () => {
  const pend = await h.makeUser("guidePartner", { professionalDetails: { panNumber: "9", approvalStatus: "pending", documents: { citizenshipDoc: doc("c"), officeImage: doc("o"), businessRegImage: doc("b") } } });
  for (let i = 0; i < 3; i++) await h.makeUser("user");
  const r = await api.get("/api/users/admin/pending-professionals", { token: admin.token });
  assert.equal(r.status, 200);
  assert.ok(r.body.data.length >= 1);
  assert.ok(r.body.data.every((u) => u.role !== "user" && u.role !== "admin"));
  assert.ok(r.body.data.some((u) => u.email === pend.email.toLowerCase()));
  assert.ok(r.body.pagination);
});

test("verification documents are served only as short-lived signed URLs (no public URL, no raw refs)", async () => {
  const r = await api.get("/api/users/admin/pending-professionals", { token: admin.token });
  const u = r.body.data.find((x) => x.professionalDetails?.citizenshipDoc);
  assert.ok(u);
  const url = u.professionalDetails.citizenshipDoc;
  assert.match(url, /api\.cloudinary\.com\/v1_1\/testcloud\/image\/download/);
  assert.match(url, /expires_at=\d+/); assert.match(url, /signature=/);
  assert.equal(u.professionalDetails.documents, undefined);
  assert.ok(!/res\.cloudinary\.com\/[^/]+\/image\/upload/.test(JSON.stringify(r.body)));   // never a public delivery URL
  assert.equal(u.password, undefined);
});

test("approval is an explicit admin action with validation; unapproved partners are blocked", async () => {
  const pend = await h.makeUser("hotelPartner", { professionalDetails: { panNumber: "9", approvalStatus: "pending" } });
  const s = await h.loginAs(api, pend);
  const form = { name: "X", description: "d", district: "K", address: "a", roomTypes: "[]" };
  assert.equal((await api.get("/api/hotels/partner/my", { token: s.token })).status, 403);
  const id = String(pend.user._id);
  const rv = `/api/users/admin/professionals/${id}/review`;
  assert.equal((await api.patch(rv, { decision: "approved" }, { token: tourist.token })).status, 403);
  assert.equal((await api.patch(rv, { decision: "maybe" }, { token: admin.token })).status, 400);
  assert.equal((await api.patch(rv, { decision: "rejected" }, { token: admin.token })).status, 400);            // reason required
  assert.equal((await api.patch(`/api/users/admin/professionals/${tourist.user.id}/review`, { decision: "approved" }, { token: admin.token })).status, 404); // can't "approve" a tourist
  assert.equal((await api.patch(rv, { decision: "approved" }, { token: admin.token })).status, 200);
  assert.equal((await api.get("/api/hotels/partner/my", { token: s.token })).status, 200);
  void form;
});

test("listing ownership: a partner can't edit or delete another partner's listing", async () => {
  const a = await h.makeUser("hotelPartner"), b = await h.makeUser("hotelPartner");
  const hotel = await Hotel.create({ owner: a.user._id, name: "A", description: "d", location: { district: "K", address: "a" }, roomTypes: [{ typeName: "D", totalRooms: 1, maxGuests: 1, pricePerNight: 1 }] });
  const sb = await h.loginAs(api, b), sa = await h.loginAs(api, a);
  assert.equal((await api.del(`/api/hotels/${hotel._id}`, { token: sb.token })).status, 404);
  assert.equal((await api.post(`/api/hotels/${hotel._id}/condition`, { note: "x" }, { token: sb.token })).status, 404);
  assert.equal((await api.post(`/api/hotels/${hotel._id}/condition`, { note: "ok", weather: "sunny", isActive: false }, { token: sa.token })).status, 200);
  assert.equal((await api.del(`/api/hotels/${hotel._id}`, { token: sa.token })).status, 200);
  assert.equal((await api.get(`/api/hotels/${hotel._id}`)).status, 404);                                         // soft-deleted
  assert.ok(await Hotel.findById(hotel._id));                                                                    // data not destroyed
});

test("public search is regex-safe and bounded; hotel detail doesn't leak the owner's e-mail", async () => {
  const o = await h.makeUser("hotelPartner");
  await Hotel.create({ owner: o.user._id, name: "Search", description: "d", location: { district: "Kathmandu", address: "a" }, roomTypes: [{ typeName: "D", totalRooms: 1, maxGuests: 1, pricePerNight: 1 }] });
  const t0 = Date.now();
  const evil = await api.get("/api/hotels?district=" + encodeURIComponent("(a+)+$"));
  assert.equal(evil.status, 200); assert.equal(evil.body.data.length, 0); assert.ok(Date.now() - t0 < 2000);
  assert.equal((await api.get("/api/hotels?district=" + encodeURIComponent("[unclosed"))).status, 200);          // would throw if unescaped
  assert.equal((await api.get("/api/hotels?district=kath")).body.data.length >= 1, true);
  assert.ok((await api.get("/api/hotels?limit=500000")).body.pagination.limit <= 50);
  const inject = await api.get("/api/hotels?category[$ne]=hotel");
  assert.equal(inject.status, 200);
  const list = await api.get("/api/hotels?district=kath");
  const one = await api.get(`/api/hotels/${list.body.data[0]._id}`);
  assert.equal(one.body.data.owner.email, undefined);
  assert.equal((await api.get("/api/hotels/not-an-id")).status, 400);
});

test("guides: degree documents are private — hidden publicly, signed for owner/admin only", async () => {
  const g = await h.makeUser("guidePartner");
  const guide = await Guide.create({ owner: g.user._id, fullName: "G", contactNumber: "1", roles: ["trekking"], pricingType: "per-day", ratesPerDay: 10, bio: "b", description: "d", dateOfBirth: new Date("1990-01-01"), degreeDocs: [doc("deg1")], degreeImages: ["https://res.cloudinary.com/old/image/upload/legacy.jpg"] });
  const pub = await api.get("/api/guides"); const one = await api.get(`/api/guides/${guide._id}`);
  for (const r of [pub, one]) {
    const s = JSON.stringify(r.body);
    assert.ok(!s.includes("degreeDocs") && !s.includes("deg1") && !s.includes("legacy.jpg") && !s.includes("verificationNote"), "degree data leaked publicly");
  }
  const gs = await h.loginAs(api, g);
  const mine = await api.get("/api/guides/partner/my", { token: gs.token });
  assert.equal(mine.body.data.degreeDocs, undefined);
  assert.ok(mine.body.data.degreeImages.some((u) => /expires_at=/.test(u)));
  const adm = await api.get("/api/guides/admin/all", { token: admin.token });
  assert.ok(adm.body.data[0].degreeImages.some((u) => /expires_at=/.test(u)));
  assert.equal((await api.patch(`/api/guides/admin/${guide._id}/verify`, { decision: "perhaps" }, { token: admin.token })).status, 400);
  assert.equal((await api.patch(`/api/guides/admin/${guide._id}/verify`, { decision: "verified" }, { token: admin.token })).status, 200);
});

test("itinerary drafts are not public; partners can annotate only PUBLISHED itineraries and only when approved", async () => {
  const { Itinerary } = require("../../src/features/itineraries/itinerary.model");
  const base = { createdBy: admin.user.id, title: "T", region: "Solu", type: "trek", difficulty: "easy", duration: 3, overview: "o" };
  const draft = await Itinerary.create({ ...base, isPublished: false }); const pub = await Itinerary.create({ ...base, isPublished: true });
  const p = await h.loginAs(api, await h.makeUser("guidePartner"));
  assert.equal((await api.get(`/api/itineraries/${draft._id}`)).status, 404);
  assert.equal((await api.get(`/api/itineraries/${draft._id}`, { token: admin.token })).status, 200);
  assert.equal((await api.post(`/api/itineraries/${draft._id}/local-update`, { note: "hi" }, { token: p.token })).status, 404);
  assert.equal((await api.post(`/api/itineraries/${pub._id}/local-update`, { note: "road closed" }, { token: p.token })).status, 200);
  assert.equal((await api.post(`/api/itineraries/${pub._id}/local-update`, { note: "x".repeat(2000) }, { token: p.token })).status, 400);
  assert.equal((await api.post(`/api/itineraries/${pub._id}/local-update`, { note: "hi" }, { token: tourist.token })).status, 403);
  const list = await api.get("/api/itineraries?limit=1000"); assert.ok(list.body.pagination.limit <= 50);
});

test("malformed JSON in multipart-style fields is a 400, not a 500", async () => {
  const o = await h.makeUser("hotelPartner"); const s = await h.loginAs(api, o);
  const r = await api.post("/api/hotels", { name: "N", description: "d", district: "K", address: "a", roomTypes: "{not json" }, { token: s.token });
  assert.equal(r.status, 400);
  const bad = await fetch(ctx.url + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops" });
  assert.equal(bad.status, 400);
});

test("admin seeder: creates admin once, never resets an existing admin, never approves professionals, never prints secrets", async () => {
  const pend = await h.makeUser("transportPartner", { professionalDetails: { panNumber: "1", approvalStatus: "pending" } });
  const email = `${h.uniq("seed")}@example.com`;
  const run = (pw, mail = email) => spawnSync(process.execPath, ["scripts/seed-admin.js"], { cwd: process.cwd(), encoding: "utf8", env: { PATH: process.env.PATH, MONGO_URI: process.env.MONGO_URI, ADMIN_EMAIL: mail, ADMIN_PASSWORD: pw } });

  const weak = run("weakpass"); assert.notEqual(weak.status, 0);
  const noEmail = run("Seed#Pass1234", ""); assert.notEqual(noEmail.status, 0);

  const first = run("Seed#Pass1234");
  assert.equal(first.status, 0, first.stderr);
  assert.ok(!(first.stdout + first.stderr).includes("Seed#Pass1234"));                  // password never printed
  assert.ok(!(first.stdout + first.stderr).includes(process.env.MONGO_URI));            // connection string never printed
  assert.equal((await api.post("/api/auth/login", { email, password: "Seed#Pass1234" })).status, 200);

  const second = run("Other#Pass99999");                                                // repeatable, non-destructive
  assert.equal(second.status, 0);
  assert.equal((await api.post("/api/auth/login", { email, password: "Seed#Pass1234" })).status, 200);
  assert.equal((await api.post("/api/auth/login", { email, password: "Other#Pass99999" })).status, 401);
  assert.equal((await User.findById(pend.user._id)).professionalDetails.approvalStatus, "pending");  // NOT auto-approved
  assert.equal(await User.countDocuments({ email }), 1);

  // an existing NON-admin account with that e-mail is not promoted or altered
  const victim = await h.makeUser("user");
  assert.equal(run("Seed#Pass1234", victim.email).status, 0);
  assert.equal((await User.findById(victim.user._id)).role, "user");
  assert.equal((await api.post("/api/auth/login", { email: victim.email, password: victim.password })).status, 200);
});

test("production config refuses to start with weak/missing security settings", () => {
  const run = (env) => spawnSync(process.execPath, ["src/server.js"], { cwd: process.cwd(), encoding: "utf8", timeout: 15000, env: { PATH: process.env.PATH, NODE_ENV: "production", ...env } });
  const r = run({ MONGO_URI: "mongodb://127.0.0.1:1/x", JWT_ACCESS_SECRET: "short", JWT_REFRESH_SECRET: "short" });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /at least 32 characters/);
  assert.ok(!(r.stdout + r.stderr).includes("short\""));
});
