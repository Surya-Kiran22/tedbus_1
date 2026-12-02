const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const config = require("../config");
const SavedRoute = require("../models/savedRoute");
const { requireAuth } = require("../middleware/auth");
const { applyTraffic } = require("../services/traffic");

const router = express.Router();
const isId = (v) => /^[a-f0-9]{24}$/i.test(String(v));
const validPoint = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
const UA = { "User-Agent": "TedBus-Internship-Project/1.0 (route planner demo)" };

async function fetchJson(url, ms = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { headers: UA, signal: ctrl.signal });
    if (!res.ok) throw new Error(`Upstream ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

// Place search (OpenStreetMap Nominatim), biased to India for this app.
router.get(
  "/planner/geocode",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.json({ results: [] });
    try {
      const data = await fetchJson(`${config.nominatimUrl}/search?format=json&limit=6&countrycodes=in&q=${encodeURIComponent(q)}`);
      res.json({ results: data.map((d) => ({ label: d.display_name, lat: Number(d.lat), lng: Number(d.lon) })) });
    } catch (e) {
      res.status(502).json({ error: "Place search is unavailable right now" });
    }
  })
);

// Plan: start, optional waypoints, end -> main route + alternatives with traffic estimates.
router.post(
  "/planner/route",
  asyncHandler(async (req, res) => {
    const { start, end, waypoints = [] } = req.body || {};
    if (!validPoint(start) || !validPoint(end)) return res.status(400).json({ error: "A valid start and destination are required" });
    if (!Array.isArray(waypoints) || waypoints.length > 8 || !waypoints.every(validPoint)) return res.status(400).json({ error: "Up to 8 valid waypoints are allowed" });
    const pts = [start, ...waypoints, end];
    const coords = pts.map((p) => `${p.lng},${p.lat}`).join(";");
    // OSRM only returns alternatives for a plain A→B request; with waypoints we get the single route.
    const alt = waypoints.length === 0 ? "3" : "false";
    let data;
    try {
      data = await fetchJson(`${config.osrmUrl}/route/v1/driving/${coords}?overview=full&geometries=geojson&alternatives=${alt}`);
    } catch (e) {
      return res.status(502).json({ error: "The routing service is unavailable right now. Please try again." });
    }
    if (data.code !== "Ok" || !data.routes || !data.routes.length) return res.status(404).json({ error: "No drivable route found between these points" });
    res.json(applyTraffic(data.routes.slice(0, 3)));
  })
);

// ---- Saved routes (per user) ----
router.get(
  "/planner/saved",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ routes: await SavedRoute.find({ user: req.user._id }).sort({ updatedAt: -1 }).lean() });
  })
);

router.post(
  "/planner/saved",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { name, start, end, waypoints = [], lastDistanceKm, lastDurationMin } = req.body || {};
    const label = String(name || "").trim().slice(0, 80);
    if (!label) return res.status(400).json({ error: "Give this route a name" });
    const point = (p) => (validPoint(p) ? { label: String(p.label || "").slice(0, 160) || `${p.lat},${p.lng}`, lat: p.lat, lng: p.lng } : null);
    const s = point(start);
    const e = point(end);
    const w = (Array.isArray(waypoints) ? waypoints : []).slice(0, 8).map(point);
    if (!s || !e || w.includes(null)) return res.status(400).json({ error: "Invalid route points" });
    if ((await SavedRoute.countDocuments({ user: req.user._id })) >= 25) return res.status(409).json({ error: "You can save up to 25 routes" });
    const saved = await SavedRoute.create({ user: req.user._id, name: label, start: s, end: e, waypoints: w, lastDistanceKm, lastDurationMin });
    res.status(201).json({ route: saved });
  })
);

router.delete(
  "/planner/saved/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Not found" });
    const r = await SavedRoute.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!r) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  })
);

module.exports = router;
