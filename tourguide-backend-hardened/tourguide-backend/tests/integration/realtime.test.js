const h = require("../helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const { io: connect } = require("socket.io-client");
const jwt = require("jsonwebtoken");

let ctx, api, Conversation, Message;
let alice, bob, carol, admin;      // alice<->bob conversation; carol is a stranger
let convo;
const sockets = [];

const open = (token, opts = {}) => new Promise((resolve, reject) => {
  const s = connect(ctx.url, { auth: { token }, transports: ["websocket"], reconnection: false, forceNew: true, ...opts });
  const events = []; s.onAny((e, ...a) => events.push({ e, a }));
  s.events = events; sockets.push(s);
  s.once("connect", () => resolve(s)); s.once("connect_error", (err) => reject(err));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const got = (s, name) => s.events.filter((x) => x.e === name);
const waitFor = async (s, name, n = 1, ms = 2000) => { const t = Date.now(); while (got(s, name).length < n) { if (Date.now() - t > ms) throw new Error(`timeout waiting for ${name}`); await sleep(20); } return got(s, name); };
const emitAck = (s, ev, payload) => new Promise((r) => { const t = setTimeout(() => r({ timeout: true }), 2000); s.emit(ev, payload, (a) => { clearTimeout(t); r(a); }); });

test.before(async () => {
  ctx = await h.startApp({ socket: true }); api = h.client(ctx.url);
  ({ Conversation, Message } = require("../../src/features/chat/chat.model"));
  const [a, b, c, ad] = await Promise.all([h.makeUser("user"), h.makeUser("hotelPartner"), h.makeUser("user"), h.makeUser("admin")]);
  alice = { ...a, s: await h.loginAs(api, a) }; bob = { ...b, s: await h.loginAs(api, b) };
  carol = { ...c, s: await h.loginAs(api, c) }; admin = { ...ad, s: await h.loginAs(api, ad) };
  const r = await api.post("/api/chat/conversations", { recipientId: String(bob.user._id) }, { token: alice.s.token });
  assert.equal(r.status, 201); convo = r.body.data;
});
test.after(async () => { sockets.forEach((s) => s.close()); await ctx.stop(); });

test("handshake auth: missing, garbage, expired and pre-password-change tokens are rejected", async () => {
  await assert.rejects(open(undefined), /Authentication required/);
  await assert.rejects(open("garbage"), /Invalid token/);
  const expired = jwt.sign({ userId: String(alice.user._id), role: "user" }, process.env.JWT_ACCESS_SECRET, { expiresIn: -10 });
  await assert.rejects(open(expired), /Invalid token/);
  const forged = jwt.sign({ userId: String(alice.user._id), role: "admin" }, "wrong-secret");
  await assert.rejects(open(forged), /Invalid token/);
  const u = await h.makeUser("user"); const old = (await h.loginAs(api, u)).token;
  await sleep(1100);
  const User = require("../../src/features/users/user.model");
  const doc = await User.findById(u.user._id).select("+password"); doc.password = "Changed#Pass123"; await doc.save();
  await assert.rejects(open(old), /Invalid token/);
  const deact = await h.makeUser("user"); const tk = (await h.loginAs(api, deact)).token;
  await User.updateOne({ _id: deact.user._id }, { isActive: false });
  await assert.rejects(open(tk), /Invalid token/);
});

test("server restores the user's rooms on connect (no client join needed); members receive messages, strangers don't", async () => {
  const sa = await open(alice.s.token), sb = await open(bob.s.token), sc = await open(carol.s.token);
  const m = await api.post(`/api/chat/conversations/${convo._id}/messages`, { text: "hello bob" }, { token: alice.s.token });
  assert.equal(m.status, 201);
  await waitFor(sb, "message:new");
  assert.equal(got(sb, "message:new")[0].a[0].text, "hello bob");
  await sleep(200);
  assert.equal(got(sc, "message:new").length, 0, "stranger received a private message");
  // REST access control
  assert.equal((await api.get(`/api/chat/conversations/${convo._id}/messages`, { token: carol.s.token })).status, 404);
  assert.equal((await api.post(`/api/chat/conversations/${convo._id}/messages`, { text: "x" }, { token: carol.s.token })).status, 404);
  [sa, sb, sc].forEach((s) => s.close());
});

test("non-members cannot send, read-mark, type or join someone else's conversation", async () => {
  const sa = await open(alice.s.token), sb = await open(bob.s.token), sc = await open(carol.s.token);
  const before = await Message.countDocuments({ conversation: convo._id });
  const ack = await emitAck(sc, "message:send", { conversationId: String(convo._id), text: "intruder" });
  assert.equal(ack.success, false);
  assert.equal(await Message.countDocuments({ conversation: convo._id }), before);

  await Conversation.updateOne({ _id: convo._id }, { $set: { [`unreadCount.${bob.user._id}`]: 5 } });
  await Message.create({ conversation: convo._id, sender: alice.user._id, text: "unread", readBy: [alice.user._id] });
  sc.emit("messages:read", { conversationId: String(convo._id) });
  sc.emit("typing:start", { conversationId: String(convo._id) });
  sc.emit("conversations:join", [String(convo._id)]);
  await sleep(300);
  const msgs = await Message.find({ conversation: convo._id, readBy: carol.user._id });
  assert.equal(msgs.length, 0, "stranger could mark messages read");
  assert.equal((await Conversation.findById(convo._id)).unreadCount.get(String(bob.user._id)), 5);
  assert.equal(got(sa, "typing:start").length + got(sb, "typing:start").length, 0);
  sc.emit("conversations:join", [String(convo._id)]);
  await api.post(`/api/chat/conversations/${convo._id}/messages`, { text: "after-join-attempt" }, { token: alice.s.token });
  await sleep(300);
  assert.equal(got(sc, "message:new").length, 0, "join request granted access to a conversation the user isn't in");

  // members can: typing + read receipts work
  sa.emit("typing:start", { conversationId: String(convo._id) });
  await waitFor(sb, "typing:start");
  sb.emit("messages:read", { conversationId: String(convo._id) });
  await waitFor(sa, "messages:seen");
  assert.equal((await Conversation.findById(convo._id)).unreadCount.get(String(bob.user._id)), 0);
  [sa, sb, sc].forEach((s) => s.close());
});

test("sending is idempotent: socket retry + REST fallback with the same clientId store and broadcast ONCE", async () => {
  const sa = await open(alice.s.token), sb = await open(bob.s.token);
  const clientId = "cid-" + h.uniq("m");
  const before = got(sb, "message:new").length;
  const [a1, a2] = [await emitAck(sa, "message:send", { conversationId: String(convo._id), text: "once", clientId }), await emitAck(sa, "message:send", { conversationId: String(convo._id), text: "once", clientId })];
  assert.equal(a1.success, true); assert.equal(a2.success, true);
  assert.equal(String(a1.data._id), String(a2.data._id));
  const rest = await api.post(`/api/chat/conversations/${convo._id}/messages`, { text: "once", clientId }, { token: alice.s.token });
  assert.equal(String(rest.body.data._id), String(a1.data._id));
  const parallel = await Promise.all(Array.from({ length: 5 }, () => emitAck(sa, "message:send", { conversationId: String(convo._id), text: "race", clientId: clientId + "-r" })));
  assert.equal(new Set(parallel.map((p) => String(p.data._id))).size, 1);
  await sleep(300);
  assert.equal(await Message.countDocuments({ conversation: convo._id, clientId }), 1);
  assert.equal(await Message.countDocuments({ conversation: convo._id, clientId: clientId + "-r" }), 1);
  assert.equal(got(sb, "message:new").length - before, 2);                  // exactly "once" + "race", no duplicates
  [sa, sb].forEach((s) => s.close());
});

test("message validation + per-socket rate limit", async () => {
  const sa = await open(alice.s.token);
  const id = String(convo._id);
  assert.equal((await emitAck(sa, "message:send", { conversationId: id, text: "   " })).success, false);
  assert.equal((await emitAck(sa, "message:send", { conversationId: id, text: "x".repeat(2001) })).success, false);
  assert.equal((await emitAck(sa, "message:send", { conversationId: "nope", text: "hi" })).success, false);
  assert.equal((await emitAck(sa, "message:send", null)).success, false);
  const results = await Promise.all(Array.from({ length: 25 }, (_, i) => emitAck(sa, "message:send", { conversationId: id, text: `burst ${i}` })));
  const ok = results.filter((r) => r.success).length;
  assert.ok(ok <= 12 && ok >= 5, `rate limit not applied (ok=${ok})`);
  sa.close();
});

test("presence: snapshot on connect, online/offline only to contacts, multi-tab aware", async () => {
  const sb = await open(bob.s.token);
  const sa = await open(alice.s.token);
  const snap = (await waitFor(sa, "presence:snapshot"))[0].a[0];
  assert.equal(snap[String(bob.user._id)], true);                           // Bob already online
  assert.equal(snap[String(carol.user._id)], undefined);                    // strangers not exposed
  const sc = await open(carol.s.token);
  await sleep(150); assert.equal(got(sc, "user:online").length, 0);
  const tab2 = await open(alice.s.token);
  sa.close(); await sleep(300);
  assert.equal(got(sb, "user:online").filter((x) => x.a[0].online === false).length, 0, "went offline while a second tab was still open");
  tab2.close();
  const t0 = Date.now();
  while (!got(sb, "user:online").some((x) => x.a[0].online === false)) { if (Date.now() - t0 > 2000) throw new Error("no offline event"); await sleep(20); }
  assert.equal(got(sb, "user:online").at(-1).a[0].online, false);
  const q = await emitAck(sb, "users:online", [String(alice.user._id), String(carol.user._id)]);
  assert.equal(q[String(alice.user._id)], false); assert.equal(q[String(carol.user._id)], undefined);
  [sb, sc].forEach((s) => s.close());
});

test("reconnect restores authorised rooms automatically", async () => {
  const sb = await open(bob.s.token);
  sb.close(); await sleep(100);
  const sb2 = await open(bob.s.token);
  await api.post(`/api/chat/conversations/${convo._id}/messages`, { text: "welcome back" }, { token: alice.s.token });
  const ev = await waitFor(sb2, "message:new");
  assert.equal(ev.at(-1).a[0].text, "welcome back");
  sb2.close();
});

test("a conversation created while online is joined immediately (no reload needed)", async () => {
  const sc = await open(carol.s.token), sb = await open(bob.s.token);
  const r = await api.post("/api/chat/conversations", { recipientId: String(bob.user._id) }, { token: carol.s.token });
  assert.equal(r.status, 201);
  await api.post(`/api/chat/conversations/${r.body.data._id}/messages`, { text: "fresh convo" }, { token: carol.s.token });
  await waitFor(sb, "message:new");
  assert.equal(got(sb, "message:new").at(-1).a[0].text, "fresh convo");
  const dup = await api.post("/api/chat/conversations", { recipientId: String(bob.user._id) }, { token: carol.s.token });
  assert.equal(String(dup.body.data._id), String(r.body.data._id));         // no duplicate conversations
  [sc, sb].forEach((s) => s.close());
});

test("itinerary & admin rooms are authorised (drafts and admin feeds are not joinable by tourists)", async () => {
  const { Itinerary } = require("../../src/features/itineraries/itinerary.model");
  const base = { createdBy: admin.user._id, title: "T", region: "R", type: "trek", difficulty: "easy", duration: 2, overview: "o" };
  const draft = await Itinerary.create({ ...base, isPublished: false }), pub = await Itinerary.create({ ...base, isPublished: true });
  const st = await open(alice.s.token), sad = await open(admin.s.token);
  st.emit("itinerary:join", String(draft._id)); st.emit("itinerary:join", String(pub._id)); st.emit("itinerary:join", "garbage");
  st.emit("fieldReports:join"); st.emit("region:join", "Narnia");
  sad.emit("itinerary:join", String(draft._id));
  await sleep(400);
  assert.ok(!ctx.io.sockets.adapter.rooms.get(`itinerary:${draft._id}`)?.has(st.id), "tourist joined a draft itinerary room");
  assert.ok(ctx.io.sockets.adapter.rooms.get(`itinerary:${pub._id}`)?.has(st.id));
  assert.ok(ctx.io.sockets.adapter.rooms.get(`itinerary:${draft._id}`)?.has(sad.id));
  assert.ok(!ctx.io.sockets.adapter.rooms.get("fieldReports:all")?.has(st.id));
  assert.ok(ctx.io.sockets.adapter.rooms.get("fieldReports:all")?.has(sad.id));
  assert.ok(!ctx.io.sockets.adapter.rooms.get("region:Narnia"));
  [st, sad].forEach((s) => s.close());
});

test("live reports: pending reports reach admins only; published reports reach everyone", async () => {
  const pro = await h.makeUser("guidePartner"); const ps = await h.loginAs(api, pro);
  const st = await open(alice.s.token), sad = await open(admin.s.token);
  const r = await api.post("/api/field-reports/live", { title: "Landslide", issueDate: new Date().toISOString(), effectiveUntil: new Date(Date.now() + 86400000).toISOString(), reporterName: "R", locationName: "Pass", sections: JSON.stringify([{ keyword: "road_conditions", description: "blocked" }]) }, { token: ps.token });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  await waitFor(sad, "liveReport:new");
  await sleep(250);
  assert.equal(got(st, "liveReport:new").length, 0, "unpublished report leaked to a tourist socket");
  assert.equal((await api.get(`/api/field-reports/live/${r.body.data._id}`)).status, 404);                          // not public until published
  assert.equal((await api.patch(`/api/field-reports/live/${r.body.data._id}/publish`, {}, { token: ps.token })).status, 403);
  assert.equal((await api.patch(`/api/field-reports/live/${r.body.data._id}/publish`, {}, { token: admin.s.token })).status, 200);
  await waitFor(st, "liveReport:published");
  assert.equal((await api.get(`/api/field-reports/live/${r.body.data._id}`)).status, 200);
  [st, sad].forEach((s) => s.close());
});

test("the server closes a socket when its access token expires (client then re-authenticates)", async () => {
  const short = jwt.sign({ userId: String(alice.user._id), role: "user" }, process.env.JWT_ACCESS_SECRET, { expiresIn: 2 });
  const s = await open(short);
  const reason = await new Promise((resolve) => { s.once("disconnect", resolve); setTimeout(() => resolve("never"), 5000); });
  assert.equal(reason, "io server disconnect");
});
