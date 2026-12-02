const Booking = require("../models/booking");
const { notify } = require("../services/notification");

const isId = (v) => /^[a-f0-9]{24}$/i.test(String(v));

const routeLabel = (b) => `${b.departureDetails.city} → ${b.arrivalDetails.city}`;

exports.addbooking = async (req, res) => {
  // The booking always belongs to the signed-in user, whatever the client sends.
  const booking = await Booking.create({ ...req.body, customerId: String(req.user._id), email: req.body.email || req.user.email });
  // Notification failures must never break a successful booking.
  notify(req.user, "booking_confirmed", {
    seats: (booking.seats || []).join(", "),
    route: routeLabel(booking),
    date: booking.departureDetails.date,
    fare: booking.fare,
  }).catch((e) => console.error("[booking] notify failed:", e.message));
  res.status(201).send(booking);
};

exports.getBooking = async (req, res) => {
  // Users can only list their own bookings (admins can list anyone's).
  if (req.params.id !== String(req.user._id) && req.user.role !== "admin") {
    return res.status(403).json({ error: "Not allowed" });
  }
  res.send(await Booking.find({ customerId: req.params.id }).lean());
};

async function ownBooking(req, res) {
  if (!isId(req.params.id)) {
    res.status(404).json({ error: "Booking not found" });
    return null;
  }
  const b = await Booking.findById(req.params.id);
  if (!b || (b.customerId !== String(req.user._id) && req.user.role !== "admin")) {
    res.status(404).json({ error: "Booking not found" });
    return null;
  }
  return b;
}

exports.cancelBooking = async (req, res) => {
  const b = await ownBooking(req, res);
  if (!b) return;
  if (b.status !== "upcoming") return res.status(409).json({ error: "Only upcoming bookings can be cancelled" });
  b.status = "cancelled";
  await b.save();
  notify(b.customerId, "booking_cancelled", { route: routeLabel(b), date: b.departureDetails.date }).catch((e) => console.error("[booking] notify failed:", e.message));
  res.json({ booking: b });
};

exports.completeBooking = async (req, res) => {
  const b = await ownBooking(req, res);
  if (!b) return;
  if (b.status === "cancelled") return res.status(409).json({ error: "A cancelled booking cannot be completed" });
  b.status = "completed";
  await b.save();
  res.json({ booking: b });
};
