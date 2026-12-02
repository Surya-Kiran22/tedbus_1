try {
  require("dotenv").config();
} catch (e) {
  /* dotenv is optional in production where env vars come from the host */
}

const list = (v) =>
  (v || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

module.exports = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET || "dev-only-secret-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  googleClientId:
    process.env.GOOGLE_CLIENT_ID ||
    "129421237209-jricn8ed4fgld4glk6k716deq5ebsmpb.apps.googleusercontent.com",
  osrmUrl: process.env.OSRM_URL || "https://router.project-osrm.org",
  nominatimUrl: process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org",
  trustedReviewerUpvotes: Number(process.env.TRUSTED_REVIEWER_UPVOTES) || 5,
  adminEmails: list(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
  clientOrigins: list(process.env.CLIENT_ORIGIN),
  email: {
    // "brevo" or "resend". With no API key the mail is only logged (still visible in notification history).
    provider: (process.env.EMAIL_PROVIDER || "brevo").toLowerCase(),
    apiKey: process.env.EMAIL_API_KEY || "",
    fromEmail: process.env.MAIL_FROM_EMAIL || "",
    fromName: process.env.MAIL_FROM_NAME || "TedBus",
  },
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY || "",
    privateKey: process.env.VAPID_PRIVATE_KEY || "",
    subject: process.env.VAPID_SUBJECT || "mailto:admin@tedbus.app",
  },
  reportHideThreshold: Number(process.env.REPORT_HIDE_THRESHOLD) || 3,
  notificationMaxAttempts: Number(process.env.NOTIFICATION_MAX_ATTEMPTS) || 3,
  supportedLanguages: ["en", "hi", "te", "ta"],
  reviewEditWindowMs: 24 * 60 * 60 * 1000,
  minReviewLength: 20,
};
