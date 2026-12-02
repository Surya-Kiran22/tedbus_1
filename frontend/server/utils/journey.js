// A journey counts as completed when the booking was explicitly marked completed
// (demo helper / operator update) or when its departure date is before today.
function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function isJourneyCompleted(booking) {
  if (!booking || booking.status === "cancelled") return false;
  if (booking.status === "completed") return true;
  const raw = booking.departureDetails && booking.departureDetails.date;
  const dep = new Date(raw);
  if (!raw || Number.isNaN(dep.getTime())) return false;
  dep.setHours(0, 0, 0, 0);
  return dep < startOfToday();
}

module.exports = { isJourneyCompleted };
