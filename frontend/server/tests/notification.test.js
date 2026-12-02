// Delivery tracking + retry logic, with the database and the email provider stubbed out.
const test = require("node:test");
const assert = require("node:assert");
const config = require("../config");
const Notification = require("../models/notification");
const Customer = require("../models/customer");

config.email.apiKey = "test-key";
config.email.fromEmail = "noreply@tedbus.test";
config.notificationMaxAttempts = 3;

const svc = require("../services/notification");

function stubNotificationCreate() {
  const created = [];
  Notification.create = async (data) => {
    const doc = { ...data, _id: "n1", channels: data.channels.map((c) => ({ attempts: 0, ...c })), save: async () => doc };
    created.push(doc);
    return doc;
  };
  return created;
}

const user = (prefs = {}) => ({
  _id: "u1",
  email: "rider@example.com",
  language: "hi",
  notificationPrefs: { email: true, push: true, promotional: false, ...prefs },
  pushSubscriptions: [],
});

test("email delivery success is tracked per channel and localised", async () => {
  const created = stubNotificationCreate();
  global.fetch = async () => ({ ok: true, status: 200, text: async () => "" });
  const n = await svc.notify(user(), "booking_confirmed", { seats: "4", route: "A → B", date: "2026-12-01", fare: 500 });
  assert.strictEqual(created.length, 1);
  assert.strictEqual(n.language, "hi");
  const email = n.channels.find((c) => c.channel === "email");
  assert.strictEqual(email.status, "sent");
  assert.ok(email.deliveredAt);
  // push has no VAPID config / subscription: recorded as skipped, not failed
  assert.strictEqual(n.channels.find((c) => c.channel === "push").status, "skipped");
  assert.strictEqual(n.channels.find((c) => c.channel === "inapp").status, "sent");
});

test("failed email is scheduled for retry with back-off, then marked failed after max attempts", async () => {
  stubNotificationCreate();
  global.fetch = async () => ({ ok: false, status: 503, text: async () => "down" });
  const n = await svc.notify(user(), "journey_reminder", { route: "A → B", date: "2026-12-01", time: "08:00" });
  const email = n.channels.find((c) => c.channel === "email");
  assert.strictEqual(email.status, "pending");
  assert.strictEqual(email.attempts, 1);
  assert.ok(email.nextRetryAt > new Date());

  // simulate the background worker picking it up twice
  Customer.findById = async () => user();
  Notification.find = () => ({ limit: async () => [n] });
  email.nextRetryAt = new Date(Date.now() - 1000);
  n.markModified = () => {};
  await svc.retryDueNotifications();
  assert.strictEqual(email.attempts, 2);
  assert.strictEqual(email.status, "pending");
  email.nextRetryAt = new Date(Date.now() - 1000);
  await svc.retryDueNotifications();
  assert.strictEqual(email.attempts, 3);
  assert.strictEqual(email.status, "failed");
  assert.match(email.lastError, /503/);
});

test("channel preferences are respected and promotions need an opt-in", async () => {
  stubNotificationCreate();
  global.fetch = async () => ({ ok: true, status: 200, text: async () => "" });
  const noEmail = await svc.notify(user({ email: false, push: false }), "booking_cancelled", { route: "A → B", date: "2026-12-01" });
  assert.deepStrictEqual(noEmail.channels.map((c) => c.channel), ["inapp"]);
  assert.strictEqual(await svc.notify(user({ promotional: false }), "promotion", { title: "Sale", message: "50% off" }), null);
  const promo = await svc.notify(user({ promotional: true }), "promotion", { title: "Sale", message: "50% off" });
  assert.strictEqual(promo.title, "Sale");
});
