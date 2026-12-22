const h = require("../helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const mail = require("../../src/integrations/email/providers/memory");

let ctx, api, User;
const XHR = { "X-Requested-With": "XMLHttpRequest" };
const lastMail = (to) => [...mail.sent].reverse().find((m) => m.to === to);
const otpFrom = (m) => (m.html.match(/\b(\d{6})\b/) || [])[1];
const cookieOf = (r) => r.setCookie.find((c) => c.startsWith("refreshToken="));

test.before(async () => { ctx = await h.startApp(); api = h.client(ctx.url); User = require("../../src/features/users/user.model"); });
test.after(() => ctx.stop());

test("signup sends a hashed, expiring OTP; wrong codes burn attempts; correct code is single-use", async () => {
  const email = `${h.uniq("s")}@example.com`;
  const r = await api.post("/api/auth/signup", { firstName: "A", lastName: "B", email, password: h.PASSWORD, confirmPassword: h.PASSWORD });
  assert.equal(r.status, 201);
  const code = otpFrom(lastMail(email));
  assert.match(code, /^\d{6}$/);

  const u = await User.findOne({ email }).select("+otp.codeHash +otp.expiresAt");
  assert.notEqual(u.otp.codeHash, code);                       // never stored in clear
  assert.ok(!JSON.stringify(u.toObject()).includes(`"${code}"`));
  assert.ok(u.otp.expiresAt > new Date());

  const wrong = code === "000000" ? "111111" : "000000";
  const w = await api.post("/api/auth/verify-otp", { email, otp: wrong });
  assert.equal(w.status, 400);
  assert.match(w.body.message, /attempt/);

  // login is refused until verified
  const early = await api.post("/api/auth/login", { email, password: h.PASSWORD });
  assert.equal(early.status, 403);

  const ok = await api.post("/api/auth/verify-otp", { email, otp: code });
  assert.equal(ok.status, 200);
  const again = await api.post("/api/auth/verify-otp", { email, otp: code });
  assert.equal(again.status, 400);                              // one-time
  assert.equal((await api.post("/api/auth/login", { email, password: h.PASSWORD })).status, 200);
});

test("attempt limit is persistent: after N wrong tries even the CORRECT code is rejected", async () => {
  const email = `${h.uniq("lim")}@example.com`;
  await api.post("/api/auth/signup", { firstName: "A", lastName: "B", email, password: h.PASSWORD, confirmPassword: h.PASSWORD });
  const code = otpFrom(lastMail(email));
  const wrong = code === "000000" ? "111111" : "000000";
  let last;
  for (let i = 0; i < 6; i++) last = await api.post("/api/auth/verify-otp", { email, otp: wrong });
  assert.equal(last.status, 429);
  const r = await api.post("/api/auth/verify-otp", { email, otp: code });
  assert.ok([400, 429].includes(r.status), `correct code accepted after lockout (status ${r.status})`);
  assert.equal((await User.findOne({ email })).isEmailVerified, false);
});

test("resend cooldown is enforced server-side (persistent) and never leaks whether an account exists", async () => {
  const email = `${h.uniq("rs")}@example.com`;
  await api.post("/api/auth/signup", { firstName: "A", lastName: "B", email, password: h.PASSWORD, confirmPassword: h.PASSWORD });
  const before = mail.sent.filter((m) => m.to === email).length;
  const r = await api.post("/api/auth/resend-otp", { email });
  assert.equal(r.status, 429);                                   // within cooldown
  assert.equal(mail.sent.filter((m) => m.to === email).length, before);
  const unknown = await api.post("/api/auth/resend-otp", { email: "nobody-here@example.com" });
  assert.equal(unknown.status, 200);                             // generic
});

test("signup does NOT claim success when the e-mail provider rejects the message", async () => {
  const email = `${h.uniq("fail")}@example.com`;
  mail.failNext = true;
  const r = await api.post("/api/auth/signup", { firstName: "A", lastName: "B", email, password: h.PASSWORD, confirmPassword: h.PASSWORD });
  assert.equal(r.status, 503);
  assert.equal(r.body.code, "EMAIL_SEND_FAILED");
  assert.equal(r.body.success, false);
  // cooldown refunded, so the user can retry immediately
  const retry = await api.post("/api/auth/signup", { firstName: "A", lastName: "B", email, password: h.PASSWORD, confirmPassword: h.PASSWORD });
  assert.equal(retry.status, 201);
});

test("login does not reveal whether the e-mail exists", async () => {
  const who = await h.makeUser();
  const a = await api.post("/api/auth/login", { email: who.email, password: "Wrong#Pass123" });
  const b = await api.post("/api/auth/login", { email: "ghost@example.com", password: "Wrong#Pass123" });
  assert.equal(a.status, 401); assert.equal(b.status, 401);
  assert.equal(a.body.message, b.body.message);
});

test("account locks after repeated failures", async () => {
  const who = await h.makeUser();
  let r;
  for (let i = 0; i < 11; i++) r = await api.post("/api/auth/login", { email: who.email, password: "Wrong#Pass123" });
  assert.equal(r.status, 429);
  const good = await api.post("/api/auth/login", { email: who.email, password: who.password });
  assert.equal(good.status, 429);                                // still locked even with the right password
});

test("refresh tokens: HttpOnly cookie, CSRF header required, rotation, reuse detection, logout revokes", async () => {
  const who = await h.makeUser();
  const s = await h.loginAs(api, who);
  const raw = cookieOf({ setCookie: (await api.post("/api/auth/login", { email: who.email, password: who.password })).setCookie });
  assert.match(raw, /HttpOnly/i);
  assert.match(raw, /SameSite=Strict/i);
  assert.ok(!JSON.stringify((await api.get("/api/users/me", { token: s.token })).body).includes("refreshToken"));

  assert.equal((await api.post("/api/auth/refresh", undefined, { cookie: s.cookie })).status, 403);          // no CSRF header
  const r1 = await api.post("/api/auth/refresh", undefined, { cookie: s.cookie, headers: XHR });
  assert.equal(r1.status, 200);
  const newCookie = cookieOf(r1).split(";")[0];
  assert.notEqual(newCookie, s.cookie);                                                                      // rotated

  const reuse = await api.post("/api/auth/refresh", undefined, { cookie: s.cookie, headers: XHR });          // old token replayed
  assert.equal(reuse.status, 401);
  const afterTheft = await api.post("/api/auth/refresh", undefined, { cookie: newCookie, headers: XHR });    // family revoked
  assert.equal(afterTheft.status, 401);

  const s2 = await h.loginAs(api, who);
  assert.equal((await api.post("/api/auth/logout", undefined, { cookie: s2.cookie })).status, 403);          // CSRF header required
  assert.equal((await api.post("/api/auth/logout", undefined, { cookie: s2.cookie, headers: XHR })).status, 200);
  assert.equal((await api.post("/api/auth/refresh", undefined, { cookie: s2.cookie, headers: XHR })).status, 401); // revoked server-side
});

test("concurrent refresh with the same token: exactly one wins", async () => {
  const who = await h.makeUser();
  const s = await h.loginAs(api, who);
  const rs = await Promise.all(Array.from({ length: 5 }, () => api.post("/api/auth/refresh", undefined, { cookie: s.cookie, headers: XHR })));
  assert.equal(rs.filter((r) => r.status === 200).length, 1);
});

test("password reset: no enumeration, single-use token, kills old sessions and access tokens", async () => {
  const who = await h.makeUser();
  const old = await h.loginAs(api, who);
  await new Promise((r) => setTimeout(r, 1100));   // JWT iat has 1-second resolution
  const unknown = await api.post("/api/auth/forgot-password", { email: "ghost2@example.com" });
  const known = await api.post("/api/auth/forgot-password", { email: who.email });
  assert.equal(unknown.status, 200); assert.equal(known.status, 200);
  assert.equal(unknown.body.message, known.body.message);
  assert.equal(mail.sent.filter((m) => m.to === "ghost2@example.com").length, 0);

  const token = decodeURIComponent((lastMail(who.email).html.match(/token=([0-9a-f]{64})/) || [])[1]);
  assert.equal(token.length, 64);
  const u = await User.findOne({ email: who.email }).select("+passwordReset.tokenHash");
  assert.notEqual(u.passwordReset.tokenHash, token);             // stored hashed

  const NEW = "N3w#Password99";
  assert.equal((await api.post("/api/auth/reset-password", { email: who.email, token, password: NEW })).status, 200);
  assert.equal((await api.post("/api/auth/reset-password", { email: who.email, token, password: "Other#Pass123" })).status, 400); // single use
  assert.equal((await api.post("/api/auth/login", { email: who.email, password: who.password })).status, 401);
  assert.equal((await api.post("/api/auth/login", { email: who.email, password: NEW })).status, 200);
  assert.equal((await api.post("/api/auth/refresh", undefined, { cookie: old.cookie, headers: XHR })).status, 401);
  assert.equal((await api.get("/api/users/me", { token: old.token })).status, 401);   // pre-reset access token dead
});

test("OTP / passwords / tokens never appear in logs", async () => {
  const logger = require("../../src/shared/utils/logger");
  const lines = [];
  const orig = console.log; const origErr = console.error;
  console.log = (...a) => lines.push(a.join(" ")); console.error = (...a) => lines.push(a.join(" "));
  process.env.LOG_IN_TESTS = "1";
  try {
    // re-evaluate logger gating by calling through redact + emit path
    logger.info("x", { otp: "654321", password: "hunter2!A", token: "tok" });
  } finally { console.log = orig; console.error = origErr; delete process.env.LOG_IN_TESTS; }
  assert.ok(!lines.join("\n").includes("654321"));
  assert.ok(!lines.join("\n").includes("hunter2"));
});
