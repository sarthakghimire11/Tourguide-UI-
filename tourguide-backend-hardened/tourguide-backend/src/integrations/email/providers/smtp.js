const nodemailer = require("nodemailer");

/**
 * SMTP — LOCAL DEVELOPMENT ONLY (e.g. Gmail app password). Render Free blocks ports 25/465/587.
 */
module.exports = () => {
  const user = (process.env.EMAIL_USER || process.env.SMTP_USER || "").trim();
  const pass = (process.env.EMAIL_APP_PASSWORD || process.env.SMTP_PASS || "").replace(/"/g, "").trim();
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465 || process.env.SMTP_SECURE === "true",
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000,
    socketTimeout: 10_000,
  });
  return {
    name: "smtp",
    async send({ from, to, subject, html }) {
      const info = await transporter.sendMail({ from, to, subject, html });
      return { id: info.messageId };
    },
  };
};
