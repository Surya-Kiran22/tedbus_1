const express = require("express");
const crypto = require("crypto");
const asyncHandler = require("../utils/asyncHandler");
const config = require("../config");
const Customer = require("../models/customer");
const { signToken, requireAuth } = require("../middleware/auth");
const { sendMail } = require("../services/email");
const { notify } = require("../services/notification");

const router = express.Router();

// What the client is allowed to see about a user.
function publicUser(u) {
  return {
    _id: u._id,
    name: u.name,
    email: u.email,
    profilePicture: u.profilePicture,
    verified: u.verified,
    verifiedVia: u.verifiedVia,
    role: u.role,
    language: u.language,
    theme: u.theme,
    notificationPrefs: u.notificationPrefs,
    createdAt: u.createdAt,
  };
}

// Google Identity Services returns an ID token ("credential"); Google validates it for us.
async function verifyGoogleToken(idToken) {
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!res.ok) throw new Error("Google rejected the token");
  const info = await res.json();
  if (info.aud !== config.googleClientId) throw new Error("Token was issued for another app");
  if (String(info.email_verified) !== "true") throw new Error("Google email is not verified");
  return info;
}

async function upsertFromProfile({ email, name, googleId, picture }, via) {
  const lower = email.toLowerCase();
  let user = await Customer.findOne({ email: lower });
  if (!user) user = new Customer({ email: lower, name: name || lower.split("@")[0] });
  if (googleId) user.googleId = googleId;
  if (picture && !user.profilePicture) user.profilePicture = picture;
  if (via === "google") {
    user.verified = true;
    user.verifiedVia = "google";
  }
  if (config.adminEmails.includes(lower)) user.role = "admin";
  await user.save();
  return user;
}

router.post(
  "/auth/google",
  asyncHandler(async (req, res) => {
    const { credential } = req.body || {};
    if (!credential) return res.status(400).json({ error: "credential is required" });
    let info;
    try {
      info = await verifyGoogleToken(credential);
    } catch (e) {
      return res.status(401).json({ error: e.message });
    }
    const user = await upsertFromProfile({ email: info.email, name: info.name, googleId: info.sub, picture: info.picture }, "google");
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

router.get("/auth/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

// ---- Email verification (6-digit code, 10 min, max 5 attempts) ----
const hashCode = (code) => crypto.createHmac("sha256", config.jwtSecret).update(String(code)).digest("hex");

router.post(
  "/auth/email/request-code",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user;
    if (user.verified) return res.json({ message: "Already verified" });
    const code = String(crypto.randomInt(100000, 1000000));
    user.emailCode = { hash: hashCode(code), expiresAt: new Date(Date.now() + 10 * 60 * 1000), attempts: 0 };
    await user.save();
    let sent = false;
    try {
      const r = await sendMail({ to: user.email, subject: "Your TedBus verification code", text: `Your verification code is ${code}. It expires in 10 minutes.` });
      sent = Boolean(r.ok);
    } catch (e) {
      console.error("[auth] verification email failed:", e.message);
    }
    // When no email provider is configured (local demo) the code is logged so the flow stays testable.
    if (!sent) console.log(`[auth] DEV verification code for ${user.email}: ${code}`);
    res.json({ message: sent ? "Verification code sent to your email" : "Email provider not configured; code logged on the server" });
  })
);

router.post(
  "/auth/email/verify",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user;
    const code = String((req.body && req.body.code) || "");
    const rec = user.emailCode;
    if (!rec || !rec.hash || !rec.expiresAt || rec.expiresAt < new Date()) return res.status(400).json({ error: "Code expired. Request a new one." });
    if (rec.attempts >= 5) return res.status(429).json({ error: "Too many attempts. Request a new code." });
    if (hashCode(code) !== rec.hash) {
      user.emailCode.attempts += 1;
      await user.save();
      return res.status(400).json({ error: "Incorrect code" });
    }
    user.verified = true;
    user.verifiedVia = "email";
    user.emailCode = undefined;
    await user.save();
    res.json({ user: publicUser(user) });
  })
);

// ---- Preferences: language, theme, notification channels (persist across devices) ----
router.patch(
  "/me/preferences",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { language, theme, notificationPrefs } = req.body || {};
    const u = req.user;
    if (language !== undefined) {
      if (!config.supportedLanguages.includes(language)) return res.status(400).json({ error: "Unsupported language" });
      u.language = language;
    }
    if (theme !== undefined) {
      if (!["light", "dark"].includes(theme)) return res.status(400).json({ error: "Invalid theme" });
      u.theme = theme;
    }
    if (notificationPrefs) {
      for (const k of ["email", "push", "promotional"]) {
        if (typeof notificationPrefs[k] === "boolean") u.notificationPrefs[k] = notificationPrefs[k];
      }
    }
    await u.save();
    res.json({ user: publicUser(u) });
  })
);

// Legacy endpoint used by the original app: kept so old clients do not break (no verification is granted here).
router.post(
  "/customer",
  asyncHandler(async (req, res) => {
    const { name, email, googleId, profilepicture } = req.body || {};
    if (!email) return res.status(400).json({ error: "email is required" });
    const existing = await Customer.findOne({ email: String(email).toLowerCase() });
    if (existing) return res.json(existing);
    const created = await Customer.create({ name, email, googleId, profilePicture: profilepicture });
    res.status(201).json(created);
  })
);

module.exports = router;
module.exports.publicUser = publicUser;
