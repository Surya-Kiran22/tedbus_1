const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const config = require("../config");
const Review = require("../models/review");
const Booking = require("../models/booking");
const Bus = require("../models/bus");
const Route = require("../models/route");
const { requireAuth, requireVerified } = require("../middleware/auth");
const { violatesGuidelines, cleanText } = require("../utils/contentFilter");
const { isJourneyCompleted } = require("../utils/journey");

const router = express.Router();
const isId = (v) => /^[a-f0-9]{24}$/i.test(String(v));
const withinEditWindow = (review) => Date.now() - new Date(review.createdAt).getTime() <= config.reviewEditWindowMs;

function validate(rating, text) {
  const r = Number(rating);
  if (!Number.isInteger(r) || r < 1 || r > 5) return "Rating must be 1 to 5 stars";
  const t = cleanText(text, 1000);
  if (t.length < config.minReviewLength) return `Review must be at least ${config.minReviewLength} characters`;
  if (violatesGuidelines(t)) return "Your review breaks the community guidelines";
  return null;
}

// Completed journeys of the signed-in user that have not been reviewed yet.
router.get(
  "/reviews/eligible",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookings = await Booking.find({ customerId: String(req.user._id) }).lean();
    const reviewed = new Set((await Review.find({ author: req.user._id }).select("booking").lean()).map((r) => String(r.booking)));
    const eligible = bookings.filter((b) => isJourneyCompleted(b) && !reviewed.has(String(b._id)));
    res.json({ bookings: eligible.map((b) => ({ _id: b._id, busId: b.busId, from: b.departureDetails.city, to: b.arrivalDetails.city, date: b.departureDetails.date })) });
  })
);

// Reviews the signed-in user already wrote (with edit eligibility).
router.get(
  "/reviews/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const reviews = await Review.find({ author: req.user._id, status: { $ne: "removed" } }).sort({ createdAt: -1 }).populate("route", "departureLocation.name arrivalLocation.name").lean();
    res.json({ reviews: reviews.map((r) => ({ ...r, upvotes: undefined, canEdit: withinEditWindow(r), editableUntil: new Date(new Date(r.createdAt).getTime() + config.reviewEditWindowMs) })) });
  })
);

router.post(
  "/reviews",
  requireAuth,
  requireVerified,
  asyncHandler(async (req, res) => {
    const { bookingId, rating, text } = req.body || {};
    if (!isId(bookingId)) return res.status(400).json({ error: "A valid booking is required" });
    const err = validate(rating, text);
    if (err) return res.status(400).json({ error: err });
    const booking = await Booking.findById(bookingId);
    if (!booking || booking.customerId !== String(req.user._id)) return res.status(403).json({ error: "You can only review your own journeys" });
    if (!isJourneyCompleted(booking)) return res.status(409).json({ error: "You can review a route only after completing the journey" });
    const bus = await Bus.findById(booking.busId);
    if (!bus) return res.status(404).json({ error: "Bus not found for this booking" });
    try {
      const review = await Review.create({ author: req.user._id, route: bus.routes, bus: bus._id, booking: booking._id, rating: Number(rating), text: cleanText(text, 1000) });
      res.status(201).json({ review });
    } catch (e) {
      if (e.code === 11000) return res.status(409).json({ error: "You already reviewed this journey" });
      throw e;
    }
  })
);

// Edit: allowed only for the author, only within 24 hours of posting.
router.patch(
  "/reviews/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Review not found" });
    const review = await Review.findById(req.params.id);
    if (!review || review.status === "removed") return res.status(404).json({ error: "Review not found" });
    if (String(review.author) !== String(req.user._id)) return res.status(403).json({ error: "Not your review" });
    if (!withinEditWindow(review)) return res.status(403).json({ error: "Reviews can only be edited within 24 hours of posting" });
    const rating = req.body.rating !== undefined ? req.body.rating : review.rating;
    const text = req.body.text !== undefined ? req.body.text : review.text;
    const err = validate(rating, text);
    if (err) return res.status(400).json({ error: err });
    review.rating = Number(rating);
    review.text = cleanText(text, 1000);
    await review.save();
    res.json({ review });
  })
);

router.post(
  "/reviews/:id/upvote",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Review not found" });
    const review = await Review.findOne({ _id: req.params.id, status: "visible" });
    if (!review) return res.status(404).json({ error: "Review not found" });
    if (String(review.author) === String(req.user._id)) return res.status(400).json({ error: "You cannot upvote your own review" });
    const uid = String(req.user._id);
    const has = review.upvotes.some((u) => String(u) === uid);
    review.upvotes = has ? review.upvotes.filter((u) => String(u) !== uid) : [...review.upvotes, req.user._id];
    review.upvoteCount = review.upvotes.length;
    await review.save();
    res.json({ upvoted: !has, upvoteCount: review.upvoteCount });
  })
);

// Public: average rating (visible reviews only) + recent reviews + trusted reviewers for a route.
router.get(
  "/routes/:routeId/reviews",
  asyncHandler(async (req, res) => {
    if (!isId(req.params.routeId)) return res.status(404).json({ error: "Route not found" });
    const route = await Route.findById(req.params.routeId).lean();
    if (!route) return res.status(404).json({ error: "Route not found" });
    const [agg] = await Review.aggregate([
      { $match: { route: route._id, status: "visible" } },
      { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    const recent = await Review.find({ route: route._id, status: "visible" }).sort({ createdAt: -1 }).limit(10).populate("author", "name profilePicture").lean();
    // Trusted reviewer = total upvotes across their visible reviews reaches the threshold.
    const totals = await Review.aggregate([
      { $match: { status: "visible" } },
      { $group: { _id: "$author", upvotes: { $sum: "$upvoteCount" } } },
      { $match: { upvotes: { $gte: config.trustedReviewerUpvotes } } },
    ]);
    const trusted = new Set(totals.map((t) => String(t._id)));
    res.json({
      route: { _id: route._id, from: route.departureLocation.name, to: route.arrivalLocation.name },
      average: agg ? Math.round(agg.avg * 10) / 10 : null,
      count: agg ? agg.count : 0,
      reviews: recent.map((r) => ({ ...r, upvotes: undefined, trusted: trusted.has(String(r.author._id)) })),
    });
  })
);

module.exports = router;
