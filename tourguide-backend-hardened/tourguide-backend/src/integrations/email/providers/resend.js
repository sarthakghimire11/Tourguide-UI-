const axios = require("axios");

/** Resend over HTTPS. Note: Resend only delivers to arbitrary recipients once a domain is verified. */
module.exports = ({ apiKey = process.env.RESEND_API_KEY } = {}) => ({
  name: "resend",
  async send({ from, to, subject, html }) {
    const res = await axios.post(
      "https://api.resend.com/emails",
      { from, to: [to], subject, html },
      { headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, timeout: 15_000 }
    );
    return { id: res.data?.id };
  },
});
