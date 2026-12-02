const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const config = require("../config");
const Notification = require("../models/notification");
const Customer = require("../models/customer");
const Booking = require("../models/booking");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { notify, retryDueNotifications, isPushConfigured } = require("../services/notification");

const router = express.Router();
const isId = (v) => /^[a-f0-9]{24}$/i.test(String(v));

router.get("/notifications/config", (req, res) => res.json({ pushEnabled: isPushConfigured(), vapidPublicKey: config.vapid.publicKey || null }));

// History (in-app log of everything we sent, with per-channel delivery status).
router.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 20;
    const filter = { user: req.user._id };
    if (req.query.type) filter.type = req.query.type;
    const [items, total, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);
    res.json({ notifications: items, total, unread, page, pages: Math.ceil(total / limit) });
  })
);

router.post(
  "/notifications/read-all",
  requireAuth,
  asyncHandler(async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ ok: true });
  })
);

router.post(
  "/notifications/:id/read",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Not found" });
    await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true });
    res.json({ ok: true });
  })
);

// Manual retry of a failed channel (user-facing "Retry" button).
router.post(
  "/notifications/:id/retry",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Not found" });
    const n = await Notification.findOne({ _id: req.params.id, user: req.user._id });
    if (!n) return res.status(404).json({ error: "Not found" });
    n.channels.forEach((c) => {
      if (c.status === "failed") {
        c.status = "pending";
        c.attempts = 0;
        c.nextRetryAt = new Date();
      }
    });
    await n.save();
    await retryDueNotifications();
    res.json({ notification: await Notification.findById(n._id) });
  })
);

router.post(
  "/notifications/push/subscribe",
  requireAuth,
  asyncHandler(async (req, res) => {
    const sub = req.body && req.body.subscription;
    if (!sub || !sub.endpoint || !sub.keys) return res.status(400).json({ error: "Invalid subscription" });
    await Customer.updateOne({ _id: req.user._id }, { $pull: { pushSubscriptions: { endpoint: sub.endpoint } } });
    await Customer.updateOne({ _id: req.user._id }, { $push: { pushSubscriptions: { endpoint: sub.endpoint, keys: sub.keys } } });
    res.json({ ok: true });
  })
);

router.post(
  "/notifications/push/unsubscribe",
  requireAuth,
  asyncHandler(async (req, res) => {
    const endpoint = req.body && req.body.endpoint;
    if (endpoint) await Customer.updateOne({ _id: req.user._id }, { $pull: { pushSubscriptions: { endpoint } } });
    res.json({ ok: true });
  })
);

// Sends the signed-in user a test notification in their own language (great for demos).
router.post(
  "/notifications/test",
  requireAuth,
  asyncHandler(async (req, res) => {
    const n = await notify(req.user, "test");
    res.status(201).json({ notification: n });
  })
);

// ---- Admin / operator triggers: schedule change + promotions ----
router.post(
  "/admin/schedule-change",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { bookingId, newTime } = req.body || {};
    if (!isId(bookingId) || !newTime) return res.status(400).json({ error: "bookingId and newTime are required" });
    const b = await Booking.findById(bookingId);
    if (!b) return res.status(404).json({ error: "Booking not found" });
    const n = await notify(b.customerId, "schedule_change", { route: `${b.departureDetails.city} → ${b.arrivalDetails.city}`, date: b.departureDetails.date, time: newTime });
    res.json({ notification: n });
  })
);

router.post(
  "/admin/promotions",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { title, message } = req.body || {};
    if (!title || !message) return res.status(400).json({ error: "title and message are required" });
    const users = await Customer.find({ "notificationPrefs.promotional": true });
    let sent = 0;
    for (const u of users) {
      if (await notify(u, "promotion", { title: String(title).slice(0, 80), message: String(message).slice(0, 300) })) sent += 1;
    }
    res.json({ recipients: sent });
  })
);

module.exports = router;
