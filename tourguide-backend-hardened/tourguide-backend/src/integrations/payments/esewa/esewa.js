/**
 * eSewa ePay v2 helpers.
 * Mode is chosen EXPLICITLY by ESEWA_MODE ("sandbox" default | "live"), never by NODE_ENV,
 * so a production-hosted demo (Render) keeps using the sandbox until you deliberately go live.
 * The secret key never leaves the server; the browser only receives the signed form fields.
 */
const crypto = require("crypto");
const config = require("../../../config/env");

const LIVE = config.ESEWA_MODE === "live";
const FORM_URL = LIVE
  ? "https://epay.esewa.com.np/api/epay/main/v2/form"
  : "https://rc-epay.esewa.com.np/api/epay/main/v2/form";
const ESEWA_VERIFY_URL = LIVE
  ? "https://epay.esewa.com.np/api/epay/transaction/status/"
  : "https://rc-epay.esewa.com.np/api/epay/transaction/status/";

const sign = (message) => crypto.createHmac("sha256", config.ESEWA_SECRET_KEY).update(message).digest("base64");
const messageFor = (fields, names) => names.split(",").map((n) => `${n}=${fields[n]}`).join(",");

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Decode + verify the base64 `data` eSewa appends to the success redirect. Never throws. */
const verifyEsewaSignature = (data) => {
  try {
    const decoded = JSON.parse(Buffer.from(String(data), "base64").toString("utf-8"));
    if (!decoded || typeof decoded !== "object" || !decoded.signature || !decoded.signed_field_names) {
      return { valid: false, decoded: decoded || {} };
    }
    const names = String(decoded.signed_field_names);
    // Only fields eSewa actually returned may be signed
    if (names.split(",").some((n) => !(n in decoded))) return { valid: false, decoded };
    return { valid: safeEqual(sign(messageFor(decoded, names)), decoded.signature), decoded };
  } catch {
    return { valid: false, decoded: {} };
  }
};

const buildEsewaPayload = ({ amount, transactionUUID, successUrl, failureUrl }) => {
  const totalAmount = amount; // no tax / service / delivery charges configured
  const signed_field_names = "total_amount,transaction_uuid,product_code";
  const fields = {
    amount,
    tax_amount: 0,
    total_amount: totalAmount,
    transaction_uuid: transactionUUID,
    product_code: config.ESEWA_PRODUCT_CODE,
    product_service_charge: 0,
    product_delivery_charge: 0,
    success_url: successUrl,
    failure_url: failureUrl,
    signed_field_names,
  };
  fields.signature = sign(messageFor(fields, signed_field_names));
  return { esewaUrl: FORM_URL, fields };
};

module.exports = { buildEsewaPayload, verifyEsewaSignature, ESEWA_VERIFY_URL, productCode: () => config.ESEWA_PRODUCT_CODE, mode: config.ESEWA_MODE };
