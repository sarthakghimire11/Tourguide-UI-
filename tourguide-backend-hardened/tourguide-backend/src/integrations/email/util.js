/** '"Name" <a@b.c>' → { name, email } */
const parseFrom = (from = "") => {
  const m = String(from).match(/^\s*"?([^"<]*)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim() || undefined, email: m[2].trim() };
  return { email: String(from).trim() };
};

/** HTML-escape anything user-controlled before it is placed into an email template. */
const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Retry transient failures (network, 429, 5xx). Never retry 4xx — the provider rejected the request. */
async function withRetry(fn, { attempts = 3, baseMs = 400 } = {}) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status = err.response?.status || err.status;
      const transient = !status || status === 429 || status >= 500;
      if (!transient || i === attempts) break;
      await sleep(baseMs * 2 ** (i - 1));
    }
  }
  throw lastErr;
}

module.exports = { parseFrom, esc, withRetry, sleep };
