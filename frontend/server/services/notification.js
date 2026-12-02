let webpush = null;
try {
  webpush = require("web-push");
} catch (e) {
  /* optional: push is skipped when the package is missing */
}
const { sendMail } = require("./email");
const config = require("../config");
const Notification = require("../models/notification");
const Customer = require("../models/customer");
const { render } = require("../i18n/messages");

// ---------- transports ----------
let pushReady = null;
function isPushConfigured() {
  if (pushReady !== null) return pushReady;
  const { vapid } = config;
  if (webpush && vapid.publicKey && vapid.privateKey) {
    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
    pushReady = true;
  } else {
    pushReady = false;
  }
  return pushReady;
}

// Exponential back-off: 1 min, 2 min, 4 min ...
const backoffMs = (attempt) => Math.min(60 * 60 * 1000, 60 * 1000 * 2 ** (attempt - 1));

// ---------- channel senders: each resolves { ok, skipped?, error? } ----------
async function sendEmail(user, n) {
  return sendMail({ to: user.email, subject: n.title, text: n.message });
}

async function sendPush(user, n) {
  if (!isPushConfigured()) return { skipped: true, error: "Web Push (VAPID) is not configured" };
  if (!user.pushSubscriptions || user.pushSubscriptions.length === 0) {
    return { skipped: true, error: "No push subscription on this account" };
  }
  const payload = JSON.stringify({ title: n.title, body: n.message, url: "/notifications", tag: String(n._id) });
  let delivered = 0;
  let lastError = null;
  const dead = [];
  for (const sub of user.pushSubscriptions) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload);
      delivered += 1;
    } catch (err) {
      lastError = err.message;
      if (err.statusCode === 404 || err.statusCode === 410) dead.push(sub.endpoint); // expired subscription
    }
  }
  if (dead.length) {
    await Customer.updateOne({ _id: user._id }, { $pull: { pushSubscriptions: { endpoint: { $in: dead } } } });
  }
  return delivered > 0 ? { ok: true } : { error: lastError || "Push delivery failed" };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const senders = { email: sendEmail, push: sendPush };

// Attempts one delivery for a channel entry and records the outcome on the document.
async function attemptChannel(notification, user, channel) {
  channel.attempts += 1;
  channel.lastAttemptAt = new Date();
  try {
    const result = await senders[channel.channel](user, notification);
    if (result.ok) {
      channel.status = "sent";
      channel.deliveredAt = new Date();
      channel.lastError = undefined;
      channel.nextRetryAt = undefined;
    } else if (result.skipped) {
      channel.status = "skipped";
      channel.lastError = result.error;
      channel.nextRetryAt = undefined;
    } else {
      throw new Error(result.error || "Delivery failed");
    }
  } catch (err) {
    channel.lastError = err.message;
    if (channel.attempts >= config.notificationMaxAttempts) {
      channel.status = "failed";
      channel.nextRetryAt = undefined;
    } else {
      channel.status = "pending";
      channel.nextRetryAt = new Date(Date.now() + backoffMs(channel.attempts));
    }
  }
}

/**
 * Create + deliver a notification in the user's language.
 * - in-app history is ALWAYS written
 * - email / push respect the user's channel preferences
 * - promotions respect the opt-in flag
 */
async function notify(userOrId, type, params = {}) {
  const user = userOrId && userOrId._id ? userOrId : await Customer.findById(userOrId);
  if (!user) return null;
  const prefs = user.notificationPrefs || {};
  if (type === "promotion" && !prefs.promotional) return null;

  const { language, title, message } = render(type, user.language, params);
  const channels = [{ channel: "inapp", status: "sent", attempts: 1, deliveredAt: new Date(), lastAttemptAt: new Date() }];
  if (prefs.email !== false) channels.push({ channel: "email", status: "pending" });
  if (prefs.push !== false) channels.push({ channel: "push", status: "pending" });

  const notification = await Notification.create({ user: user._id, type, language, title, message, meta: params, channels });
  await Promise.all(
    notification.channels.filter((c) => c.channel !== "inapp").map((c) => attemptChannel(notification, user, c))
  );
  await notification.save();
  return notification;
}

// Called by the background worker: retries every pending channel whose time has come.
async function retryDueNotifications() {
  const due = await Notification.find({
    channels: { $elemMatch: { status: "pending", nextRetryAt: { $lte: new Date() } } },
  }).limit(50);
  for (const n of due) {
    const user = await Customer.findById(n.user);
    if (!user) continue;
    for (const c of n.channels) {
      if (c.status === "pending" && c.nextRetryAt && c.nextRetryAt <= new Date()) {
        await attemptChannel(n, user, c);
      }
    }
    n.markModified("channels");
    await n.save();
  }
  return due.length;
}

module.exports = { notify, retryDueNotifications, isPushConfigured, backoffMs };
