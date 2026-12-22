require("../helpers");
const test = require("node:test");
const assert = require("node:assert/strict");

test("OTP is 6 digits, hashed with a keyed hash, compared in constant time", () => {
  const { generateOTP, hashOTP, safeEqualHex } = require("../../src/shared/utils/otp");
  for (let i = 0; i < 200; i++) assert.match(generateOTP(), /^\d{6}$/);
  const h = hashOTP("a@b.com", "123456");
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.notEqual(h, hashOTP("a@b.com", "123457"));
  assert.notEqual(h, hashOTP("c@b.com", "123456"));          // bound to the e-mail
  assert.ok(safeEqualHex(h, hashOTP("a@b.com", "123456")));
  assert.equal(safeEqualHex(h, "abc"), false);
});

test("regex escaping neutralises regex injection / ReDoS input", () => {
  const { ciContains } = require("../../src/shared/utils/regex");
  const re = ciContains("(a+)+$.*");
  assert.equal(re.test("(a+)+$.*"), true);
  assert.equal(re.test("aaaaaaaaaaaaaaaaaaaaaaaa!"), false);
  assert.equal(ciContains("kath").test("Kathmandu"), true);
});

test("pagination is bounded", () => {
  const { parsePagination } = require("../../src/shared/utils/pagination");
  assert.deepEqual(parsePagination({ page: "3", limit: "10" }), { page: 3, limit: 10, skip: 20 });
  assert.equal(parsePagination({ limit: "100000" }).limit, 100);
  assert.equal(parsePagination({ page: "-5", limit: "0" }).page, 1);
  assert.equal(parsePagination({ page: "abc" }).skip, 0);
});

test("sanitize strips Mongo operators and collapses array query values", () => {
  const { sanitize } = require("../../src/core/middleware/sanitize");
  const req = { body: { email: { $ne: null }, ok: "x", nested: { "$where": "1", a: 1 } }, params: {}, query: { district: ["a", "b"], "$gt": "1", limit: "99999" } };
  sanitize(req, {}, () => {});
  assert.deepEqual(req.body.email, {});
  assert.equal(req.body.nested.$where, undefined);
  assert.equal(req.query.district, "b");
  assert.equal(req.query.$gt, undefined);
  assert.equal(req.query.limit, "100");
});

test("logger redacts secrets", () => {
  const logger = require("../../src/shared/utils/logger");
  const out = logger.redact({ password: "p", otp: "123456", token: "t", nested: { authorization: "Bearer x", keep: 1 }, mongo_uri: "mongodb://u:p@h" });
  assert.equal(out.password, "[REDACTED]");
  assert.equal(out.otp, "[REDACTED]");
  assert.equal(out.token, "[REDACTED]");
  assert.equal(out.nested.authorization, "[REDACTED]");
  assert.equal(out.nested.keep, 1);
  assert.equal(out.mongo_uri, "[REDACTED]");
});

test("eSewa: signature verification accepts genuine data and rejects tampering", () => {
  const crypto = require("crypto");
  const config = require("../../src/config/env");
  const { verifyEsewaSignature, buildEsewaPayload } = require("../../src/integrations/payments/esewa/esewa");
  const p = buildEsewaPayload({ amount: 500, transactionUUID: "TG-1", successUrl: "https://x/s", failureUrl: "https://x/f" });
  assert.match(p.esewaUrl, /rc-epay\.esewa\.com\.np/);          // sandbox by explicit ESEWA_MODE
  assert.equal(p.fields.total_amount, 500);
  assert.ok(!JSON.stringify(p).includes(config.ESEWA_SECRET_KEY)); // secret never sent to the browser
  const mk = (o) => {
    const d = { transaction_code: "ABC", status: "COMPLETE", total_amount: "500.0", transaction_uuid: "TG-1", product_code: "EPAYTEST", signed_field_names: "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names", ...o };
    const msg = d.signed_field_names.split(",").map((n) => `${n}=${d[n]}`).join(",");
    d.signature = crypto.createHmac("sha256", config.ESEWA_SECRET_KEY).update(msg).digest("base64");
    return d;
  };
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64");
  assert.equal(verifyEsewaSignature(enc(mk({}))).valid, true);
  const tampered = mk({}); tampered.total_amount = "1.0";
  assert.equal(verifyEsewaSignature(enc(tampered)).valid, false);
  assert.equal(verifyEsewaSignature("not-base64-json").valid, false);
  assert.equal(verifyEsewaSignature(enc({ total_amount: "5" })).valid, false);
});

test("booking date helpers validate input", () => {
  const d = require("../../src/features/bookings/booking.dates");
  assert.throws(() => d.parseDay("2026-13-45", "x"));
  assert.throws(() => d.parseDay("garbage", "x"));
  assert.equal(d.intIn("3", 1, 5, "n"), 3);
  assert.throws(() => d.intIn(0, 1, 5, "n"));
  assert.throws(() => d.intIn(1.5, 1, 5, "n"));
});

test("signed URLs for private documents expire and carry a signature", () => {
  require("../../src/config/cloudinary");
  const { signedDownloadUrl } = require("../../src/integrations/cloudinary/cleanup");
  const url = signedDownloadUrl({ publicId: "tourguide/private/x", resourceType: "image", format: "jpg", deliveryType: "authenticated" });
  assert.match(url, /^https:\/\/api\.cloudinary\.com\//);
  assert.match(url, /expires_at=\d+/);
  assert.match(url, /signature=/);
  assert.match(url, /type=authenticated/);
  assert.ok(!url.includes("test_cloudinary_secret_value"));
  const exp = Number(url.match(/expires_at=(\d+)/)[1]);
  assert.ok(exp - Date.now() / 1000 <= 301 && exp > Date.now() / 1000);
  assert.equal(signedDownloadUrl(null), null);
});

test("upload storage engine rejects wrong MIME, wrong extension and content that doesn't match its type", async () => {
  const { CloudinaryStorageEngine } = require("../../src/integrations/cloudinary/storage.engine");
  const { Readable } = require("stream");
  const eng = new CloudinaryStorageEngine({ folder: "tourguide/x", resourceType: "auto", allowedMimes: ["image/jpeg", "image/png", "application/pdf"], maxBytes: 1024 * 1024, allPrivate: true });
  const run = (mimetype, originalname, buf) => new Promise((resolve) =>
    eng._handleFile({}, { mimetype, originalname, fieldname: "f", stream: Readable.from([buf]) }, (e) => resolve(e)));
  assert.equal((await run("text/html", "a.html", Buffer.from("<script>"))).code, "INVALID_MIME");
  assert.equal((await run("image/jpeg", "a.exe", Buffer.alloc(50))).code, "INVALID_EXT");
  const fake = await run("image/png", "a.png", Buffer.from("<html><script>alert(1)</script></html>".padEnd(64, " ")));
  assert.equal(fake.code, "INVALID_MAGIC");
});
