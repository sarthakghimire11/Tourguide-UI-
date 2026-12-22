/**
 * Email service abstraction.
 *   EMAIL_PROVIDER=brevo | resend  → HTTPS APIs (use these on Render Free)
 *   EMAIL_PROVIDER=smtp            → local development only
 *   EMAIL_PROVIDER=memory          → automated tests only
 * Every send* function RESOLVES only if the provider accepted the message, and REJECTS otherwise —
 * callers must not tell users "email sent" unless the promise resolved.
 */
const config = require("../../config/env");
const logger = require("../../shared/utils/logger");
const { esc, withRetry } = require("./util");

let provider;
const getProvider = () => {
  if (provider) return provider;
  const name = config.EMAIL_PROVIDER;
  const factories = {
    brevo: () => require("./providers/brevo")(),
    resend: () => require("./providers/resend")(),
    smtp: () => require("./providers/smtp")(),
    memory: () => require("./providers/memory")(),
  };
  if (!factories[name]) throw new Error(`Unknown EMAIL_PROVIDER "${name}"`);
  provider = factories[name]();
  logger.info("Email provider ready", { provider: provider.name });
  return provider;
};

const fromAddress = () => {
  if (process.env.EMAIL_FROM) return process.env.EMAIL_FROM;
  if (process.env.SMTP_FROM) return process.env.SMTP_FROM;
  const addr = (process.env.EMAIL_FROM_ADDRESS || process.env.EMAIL_USER || process.env.SMTP_USER || "").trim();
  return `"TourGuide UI" <${addr}>`;
};

async function deliver({ to, subject, html }) {
  const p = getProvider();
  try {
    const out = await withRetry(() => p.send({ from: fromAddress(), to, subject, html }));
    logger.info("Email sent", { provider: p.name, subject }); // no recipient, no content
    return out;
  } catch (err) {
    logger.error("Email delivery failed", {
      provider: p.name, subject, status: err.response?.status || err.status,
      error: err.response?.data?.message || err.message,
    });
    const e = new Error("Email delivery failed");
    e.code = "EMAIL_DELIVERY_FAILED";
    throw e;
  }
}

const wrap = (content) => `
  <div style="font-family:'Inter',Arial,sans-serif;max-width:560px;margin:auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e7e5e4;">
    <div style="background:linear-gradient(135deg,#0369a1,#0ea5e9);padding:32px 32px 24px;">
      <h1 style="margin:0;font-size:22px;font-weight:700;color:#ffffff;">TourGuide<span style="color:#fde68a;">UI</span></h1>
      <p style="margin:4px 0 0;font-size:13px;color:#bae6fd;">Nepal's Adventure &amp; Trekking Hub</p>
    </div>
    <div style="padding:32px;">${content}</div>
    <div style="padding:20px 32px;border-top:1px solid #f5f5f4;background:#fafaf9;">
      <p style="margin:0;font-size:12px;color:#a8a29e;text-align:center;">
        You're receiving this because you have an account on TourGuide UI.
      </p>
    </div>
  </div>`;

const btn = (text, url) =>
  `<a href="${esc(url)}" style="display:inline-block;margin-top:20px;padding:12px 28px;background:#0369a1;color:#fff;font-weight:600;font-size:14px;border-radius:10px;text-decoration:none;">${esc(text)}</a>`;

const svcName = (booking) => booking.service?.name || booking.service?.vehicleName || booking.service?.fullName || "Service";

const sendOTPEmail = (toEmail, firstName, otp) =>
  deliver({
    to: toEmail,
    subject: "Verify your TourGuide UI account",
    html: wrap(`
      <h2 style="margin:0 0 8px;font-size:20px;color:#1c1917;">Hi ${esc(firstName)} 👋</h2>
      <p style="color:#57534e;font-size:15px;">Use this code to verify your email. Expires in <strong>${config.OTP_EXPIRES_MINUTES} minutes</strong>.</p>
      <div style="text-align:center;margin:28px 0;">
        <div style="display:inline-block;background:#f0f9ff;border:2px solid #bae6fd;border-radius:14px;padding:18px 36px;">
          <span style="font-size:36px;font-weight:800;letter-spacing:8px;color:#0369a1;">${esc(otp)}</span>
        </div>
      </div>
      <p style="color:#78716c;font-size:12px;">Never share this code with anyone. If you didn't request it, ignore this email.</p>
    `),
  });

const sendPasswordResetEmail = (toEmail, firstName, resetUrl) =>
  deliver({
    to: toEmail,
    subject: "Reset your TourGuide UI password",
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;">
      <div style="background:linear-gradient(135deg,#0369a1,#0ea5e9);padding:28px;border-radius:16px 16px 0 0;">
        <h1 style="margin:0;font-size:20px;color:#fff;">TourGuide<span style="color:#fde68a;">UI</span></h1>
      </div>
      <div style="padding:28px;border:1px solid #e7e5e4;border-top:none;border-radius:0 0 16px 16px;">
        <h2 style="color:#1c1917;margin:0 0 8px;">Password reset request</h2>
        <p style="color:#57534e;">Hi <strong>${esc(firstName)}</strong>, click the button below to reset your password. This link expires in <strong>15 minutes</strong>.</p>
        <a href="${esc(resetUrl)}" style="display:inline-block;margin:20px 0;padding:12px 28px;background:#0369a1;color:#fff;font-weight:600;border-radius:10px;text-decoration:none;">Reset my password</a>
        <p style="color:#78716c;font-size:12px;">If you didn't request this, ignore this email — your password won't change.</p>
      </div>
    </div>`,
  });

const sendBookingConfirmationEmail = (user, booking) =>
  deliver({
    to: user.email,
    subject: `Booking confirmed — ${svcName(booking)}`,
    html: wrap(`
      <h2 style="margin:0 0 8px;font-size:20px;color:#1c1917;">Booking Confirmed!</h2>
      <p style="color:#57534e;">Hi <strong>${esc(user.firstName)}</strong>, your booking is confirmed and payment received.</p>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:20px 0;">
        <table style="width:100%;font-size:14px;color:#1c1917;">
          <tr><td style="color:#78716c;padding:5px 0;">Service</td><td style="font-weight:600;">${esc(svcName(booking))}</td></tr>
          <tr><td style="color:#78716c;padding:5px 0;">Type</td><td style="text-transform:capitalize;">${esc(booking.serviceType)}</td></tr>
          <tr><td style="color:#78716c;padding:5px 0;">Amount Paid</td><td style="font-weight:700;color:#0369a1;">NPR ${esc(booking.totalAmount?.toLocaleString())}</td></tr>
          <tr><td style="color:#78716c;padding:5px 0;">Transaction ID</td><td style="font-size:12px;font-family:monospace;">${esc(booking.payment?.transactionId || "N/A")}</td></tr>
        </table>
      </div>
      ${btn("View my bookings", config.CLIENT_URL + "/bookings")}
    `),
  });

const sendBookingStatusEmail = (user, booking, newStatus) => {
  const map = {
    confirmed: { emoji: "✅", label: "Confirmed", color: "#166534", bg: "#dcfce7" },
    cancelled: { emoji: "❌", label: "Cancelled", color: "#991b1b", bg: "#fee2e2" },
    completed: { emoji: "🏁", label: "Completed", color: "#1e40af", bg: "#dbeafe" },
  };
  const cfg = map[newStatus] || { emoji: "ℹ️", label: String(newStatus), color: "#1c1917", bg: "#f5f5f4" };
  return deliver({
    to: user.email,
    subject: `${cfg.emoji} Booking ${cfg.label} — ${svcName(booking)}`,
    html: wrap(`
      <h2 style="margin:0 0 8px;font-size:20px;color:#1c1917;">Booking ${esc(cfg.label)} ${cfg.emoji}</h2>
      <p style="color:#57534e;">Hi <strong>${esc(user.firstName)}</strong>, your booking for <strong>${esc(svcName(booking))}</strong> has been updated to <strong>${esc(cfg.label)}</strong>.</p>
      ${booking.partnerNote ? `<div style="background:${cfg.bg};border-radius:10px;padding:14px;margin:16px 0;"><p style="margin:0;font-size:13px;color:${cfg.color};">Partner note: ${esc(booking.partnerNote)}</p></div>` : ""}
      ${btn("View booking", config.CLIENT_URL + "/bookings")}
    `),
  });
};

const sendApprovalEmail = (user, approved, reason) =>
  deliver({
    to: user.email,
    subject: approved ? "Your professional account is approved!" : "Professional application update",
    html: wrap(
      approved
        ? `<h2 style="color:#1c1917;">You're approved!</h2>
           <p style="color:#57534e;">Hi <strong>${esc(user.firstName)}</strong>, your professional account is now active. Start managing your listings!</p>
           ${btn("Go to dashboard", config.CLIENT_URL + "/professional")}`
        : `<h2 style="color:#1c1917;">Application not approved</h2>
           <p style="color:#57534e;">Hi <strong>${esc(user.firstName)}</strong>, we couldn't approve your application at this time.</p>
           ${reason ? `<div style="background:#fee2e2;border-radius:10px;padding:14px;margin:16px 0;"><p style="margin:0;font-size:13px;color:#991b1b;">Reason: ${esc(reason)}</p></div>` : ""}
           <p style="color:#78716c;font-size:13px;">Contact support if you believe this is a mistake.</p>`
    ),
  });

const sendInquiryNotificationEmail = (toEmail, toName, fromName, message, replyUrl) =>
  deliver({
    to: toEmail,
    subject: `New message from ${String(fromName).replace(/[\r\n]+/g, " ").slice(0, 80)}`,
    html: wrap(`
      <h2 style="color:#1c1917;">New message from ${esc(fromName)}</h2>
      <p style="color:#57534e;">Hi <strong>${esc(toName)}</strong>, you have a new message on TourGuide UI.</p>
      <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:16px;margin:20px 0;">
        <p style="margin:0;font-size:14px;color:#1c1917;">"${esc(message)}"</p>
      </div>
      ${btn("Reply now", replyUrl)}
    `),
  });

module.exports = {
  deliver,
  sendOTPEmail, sendPasswordResetEmail, sendBookingConfirmationEmail,
  sendBookingStatusEmail, sendApprovalEmail, sendInquiryNotificationEmail,
  // kept for backwards compatibility with the old module surface
  generateOTP: require("../../shared/utils/otp").generateOTP,
  __resetProviderForTests: () => { provider = undefined; },
};
