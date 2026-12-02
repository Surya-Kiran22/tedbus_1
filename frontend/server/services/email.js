const config = require("../config");

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function wrap(title, message) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #eee;border-radius:8px;overflow:hidden">
<div style="background:#d84e55;color:#fff;padding:14px 20px;font-weight:bold">TedBus</div>
<div style="padding:20px"><h2 style="margin-top:0">${escapeHtml(title)}</h2><p style="line-height:1.5">${escapeHtml(message)}</p></div>
<div style="background:#fafafa;color:#888;padding:10px 20px;font-size:12px">You can change email preferences in your TedBus profile.</div></div>`;
}

function isConfigured() {
  return Boolean(config.email.apiKey && config.email.fromEmail);
}

/**
 * Sends one email through Brevo or Resend's HTTP API (Node 18+ global fetch, no SMTP needed).
 * Resolves { ok } | { skipped, error } and throws on a failed delivery so callers can retry.
 */
async function sendMail({ to, subject, text }) {
  if (!isConfigured()) return { skipped: true, error: "Email provider is not configured" };
  const html = wrap(subject, text);
  const { provider, apiKey, fromEmail, fromName } = config.email;
  let res;
  if (provider === "resend") {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `${fromName} <${fromEmail}>`, to: [to], subject, text, html }),
    });
  } else {
    res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: fromName, email: fromEmail }, to: [{ email: to }], subject, textContent: text, htmlContent: html }),
    });
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${provider} responded ${res.status} ${body.slice(0, 160)}`);
  }
  return { ok: true };
}

module.exports = { sendMail, isConfigured, wrap };
