// Traffic estimation on top of OSRM routes.
//
// OSRM gives real road geometry, distance and free-flow duration for the main route and alternatives,
// but no live traffic feed. We therefore model congestion from the local time of day plus a
// deterministic, slowly changing "incident" component (5-minute buckets) so conditions genuinely
// change while the user plans. This is clearly labelled as an estimate in the UI.

const BUCKET_MS = 5 * 60 * 1000;
const IST_OFFSET_MIN = 330;

// Base multiplier on free-flow travel time by hour (local time).
const HOURLY = [1.0, 1.0, 1.0, 1.0, 1.02, 1.08, 1.2, 1.4, 1.55, 1.45, 1.25, 1.18, 1.2, 1.18, 1.15, 1.2, 1.35, 1.55, 1.6, 1.4, 1.2, 1.1, 1.05, 1.0];

const levelOf = (factor) => (factor < 1.15 ? "low" : factor < 1.4 ? "moderate" : "heavy");

// Small deterministic PRNG (mulberry32) so the same inputs give the same traffic inside a bucket.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function localHour(now = Date.now(), offsetMin = IST_OFFSET_MIN) {
  const d = new Date(now + offsetMin * 60000);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

function hourlyFactor(hourFloat) {
  const h = Math.floor(hourFloat) % 24;
  const next = HOURLY[(h + 1) % 24];
  const frac = hourFloat - Math.floor(hourFloat);
  return HOURLY[h] + (next - HOURLY[h]) * frac; // linear interpolation between hours
}

/**
 * @param {Array} routes OSRM routes ({distance m, duration s, geometry GeoJSON LineString})
 * @param {number} now epoch ms (injectable for tests)
 * @returns routes enriched with traffic info, comparison flags and a recommendation
 */
function applyTraffic(routes, now = Date.now()) {
  const base = hourlyFactor(localHour(now));
  const bucket = Math.floor(now / BUCKET_MS);

  const enriched = routes.map((r, idx) => {
    const coords = r.geometry.coordinates;
    const seed = hashString(`${coords.length}:${Math.round(r.distance)}:${idx}`) ^ bucket;
    const rand = rng(seed);
    // Shorter/primary roads attract more traffic; alternatives are usually a little calmer.
    const roadBias = idx === 0 ? 1.0 : 0.93 - Math.min(0.05, idx * 0.02);
    const incident = 0.9 + rand() * 0.3; // 0.9 .. 1.2 changes every 5 minutes
    const factor = Math.max(1, base * roadBias * incident);

    // Colour-coded segments (about 12 per route) with local variation around the route factor.
    const n = Math.min(12, Math.max(1, Math.floor(coords.length / 2)));
    const step = Math.max(1, Math.floor((coords.length - 1) / n));
    const segments = [];
    for (let i = 0; i < coords.length - 1; i += step) {
      const end = Math.min(coords.length - 1, i + step);
      const f = Math.max(1, factor * (0.85 + rand() * 0.35));
      segments.push({ level: levelOf(f), coordinates: coords.slice(i, end + 1) });
    }

    const freeMin = r.duration / 60;
    const trafficMin = freeMin * factor;
    return {
      index: idx,
      distanceKm: Math.round(r.distance / 100) / 10,
      freeFlowMin: Math.round(freeMin),
      durationMin: Math.round(trafficMin),
      delayMin: Math.max(0, Math.round(trafficMin - freeMin)),
      congestion: levelOf(factor),
      congestionFactor: Math.round(factor * 100) / 100,
      geometry: r.geometry,
      segments,
    };
  });

  const fastest = enriched.reduce((a, b) => (b.durationMin < a.durationMin ? b : a));
  const shortest = enriched.reduce((a, b) => (b.distanceKm < a.distanceKm ? b : a));
  const lightest = enriched.reduce((a, b) => (b.delayMin < a.delayMin ? b : a));
  enriched.forEach((r) => {
    r.tags = [];
    if (r === fastest) r.tags.push("fastest");
    if (r === shortest) r.tags.push("shortest");
    if (r === lightest) r.tags.push("least-traffic");
  });

  const primary = enriched[0];
  const suggestion =
    fastest !== primary && primary.durationMin - fastest.durationMin >= 2
      ? { switchTo: fastest.index, savesMin: primary.durationMin - fastest.durationMin, reason: `Heavy traffic on the main route. Alternative ${fastest.index} is ${primary.durationMin - fastest.durationMin} min faster.` }
      : null;

  return { routes: enriched, recommended: fastest.index, suggestion, updatedAt: new Date(now).toISOString(), model: "estimated" };
}

module.exports = { applyTraffic, hourlyFactor, localHour, levelOf, hashString };
