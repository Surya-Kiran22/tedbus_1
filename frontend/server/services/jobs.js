const Booking = require("../models/booking");
const { notify, retryDueNotifications } = require("./notification");

const MINUTE = 60 * 1000;

async function sendJourneyReminders() {
  // Departure date is stored as a YYYY-MM-DD string; remind the day before travel.
  const t = new Date();
  t.setDate(t.getDate() + 1);
  const tomorrow = t.toISOString().split("T")[0];
  const bookings = await Booking.find({ reminderSent: { $ne: true }, status: "upcoming", "departureDetails.date": tomorrow });
  for (const b of bookings) {
    await notify(b.customerId, "journey_reminder", {
      route: `${b.departureDetails.city} → ${b.arrivalDetails.city}`,
      date: b.departureDetails.date,
      time: `${b.departureDetails.time}:00`,
    });
    b.reminderSent = true;
    await b.save();
  }
}

function safe(name, fn) {
  return async () => {
    try {
      await fn();
    } catch (err) {
      console.error(`[jobs] ${name} failed:`, err.message);
    }
  };
}

function startJobs() {
  const retry = setInterval(safe("retry", retryDueNotifications), MINUTE);
  const reminders = setInterval(safe("reminders", sendJourneyReminders), 60 * MINUTE);
  retry.unref();
  reminders.unref();
  safe("reminders", sendJourneyReminders)();
  console.log("Background jobs started (notification retry every 1 min, reminders hourly)");
}

module.exports = { startJobs, sendJourneyReminders };
