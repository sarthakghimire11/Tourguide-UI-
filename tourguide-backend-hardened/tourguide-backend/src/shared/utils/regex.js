/** Escape user input for safe use inside a RegExp (prevents ReDoS / regex injection). */
const escapeRegex = (s) => String(s ?? "").slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ciContains = (s) => new RegExp(escapeRegex(s), "i");
module.exports = { escapeRegex, ciContains };
