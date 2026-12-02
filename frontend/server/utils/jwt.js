// Minimal HS256 JWT (sign + verify) built on Node's crypto, so no extra dependency is needed.
const crypto = require("crypto");

const b64 = (buf) => Buffer.from(buf).toString("base64url");
const parseExpiry = (v) => {
  const m = /^(\d+)([smhd])$/.exec(String(v));
  if (!m) return 7 * 86400;
  return Number(m[1]) * { s: 1, m: 60, h: 3600, d: 86400 }[m[2]];
};

function sign(payload, secret, expiresIn = "7d") {
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64(JSON.stringify({ ...payload, iat: now, exp: now + parseExpiry(expiresIn) }));
  const sig = crypto.createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}

function verify(token, secret) {
  const parts = String(token).split(".");
  if (parts.length !== 3) throw new Error("Malformed token");
  const expected = crypto.createHmac("sha256", secret).update(`${parts[0]}.${parts[1]}`).digest();
  const given = Buffer.from(parts[2], "base64url");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) throw new Error("Bad signature");
  const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) throw new Error("Token expired");
  return payload;
}

module.exports = { sign, verify };
