const axios = require("axios");
const { parseFrom } = require("./util");

/** Brevo (Sendinblue) transactional email over HTTPS (port 443) — works on Render Free. */
module.exports = ({ apiKey = process.env.BREVO_API_KEY } = {}) => ({
  name: "brevo",
  async send({ from, to, subject, html }) {
    const sender = parseFrom(from);
    const res = await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      { sender, to: [{ email: to }], subject, htmlContent: html },
      { headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" }, timeout: 15_000 }
    );
    return { id: res.data?.messageId };
  },
});
