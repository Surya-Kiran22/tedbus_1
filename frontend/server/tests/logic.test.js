const test = require("node:test");
const assert = require("node:assert");
const jwt = require("../utils/jwt");
const { render, templates } = require("../i18n/messages");
const { applyTraffic, hourlyFactor, levelOf } = require("../services/traffic");
const { isJourneyCompleted } = require("../utils/journey");
const { violatesGuidelines, cleanText } = require("../utils/contentFilter");
const { backoffMs } = require("../services/notification");

const line = (n) => ({ type: "LineString", coordinates: Array.from({ length: n }, (_, i) => [78 + i * 0.01, 17 + i * 0.01]) });
const osrm = [
  { distance: 100000, duration: 6000, geometry: line(30) },
  { distance: 112000, duration: 6300, geometry: line(40) },
];

test("jwt signs, verifies and rejects tampering/expiry", () => {
  const t = jwt.sign({ sub: "u1" }, "secret", "1h");
  assert.strictEqual(jwt.verify(t, "secret").sub, "u1");
  assert.throws(() => jwt.verify(t, "other"));
  assert.throws(() => jwt.verify(jwt.sign({ sub: "u1" }, "secret", "0s"), "secret"));
});

test("notification templates exist in every language and fall back to English", () => {
  const types = Object.keys(templates.en);
  for (const lang of ["hi", "te", "ta"]) for (const t of types) assert.ok(templates[lang][t], `${lang}.${t} missing`);
  assert.strictEqual(render("test", "fr").language, "en");
  const r = render("booking_confirmed", "hi", { seats: "4", route: "A → B", date: "2026-12-01", fare: 500 });
  assert.match(r.message, /A → B/);
  assert.strictEqual(r.language, "hi");
});

test("retry back-off doubles and is capped", () => {
  assert.strictEqual(backoffMs(1), 60000);
  assert.strictEqual(backoffMs(2), 120000);
  assert.ok(backoffMs(30) <= 3600000);
});

test("traffic: rush hour is heavier than night, levels map correctly", () => {
  assert.ok(hourlyFactor(8.5) > hourlyFactor(2));
  assert.strictEqual(levelOf(1.0), "low");
  assert.strictEqual(levelOf(1.2), "moderate");
  assert.strictEqual(levelOf(1.6), "heavy");
});

test("traffic: enriches routes, tags fastest and is deterministic within a 5-min bucket", () => {
  const now = Date.UTC(2026, 11, 1, 3, 0, 0); // 08:30 IST (peak)
  const a = applyTraffic(osrm, now);
  const b = applyTraffic(osrm, now + 60000);
  assert.strictEqual(a.routes.length, 2);
  assert.ok(a.routes[0].durationMin >= a.routes[0].freeFlowMin);
  assert.deepStrictEqual(a.routes.map((r) => r.durationMin), b.routes.map((r) => r.durationMin));
  assert.ok(a.routes.some((r) => r.tags.includes("fastest")));
  assert.ok(a.routes[0].segments.length > 1);
  const later = applyTraffic(osrm, now + 3 * 3600000);
  assert.notDeepStrictEqual(a.routes.map((r) => r.congestionFactor), later.routes.map((r) => r.congestionFactor));
});

test("journey completion: explicit status, past date, cancelled and future", () => {
  const mk = (status, date) => ({ status, departureDetails: { date } });
  assert.ok(isJourneyCompleted(mk("completed", "2099-01-01")));
  assert.ok(isJourneyCompleted(mk("upcoming", "2020-01-01")));
  assert.ok(!isJourneyCompleted(mk("upcoming", "2099-01-01")));
  assert.ok(!isJourneyCompleted(mk("cancelled", "2020-01-01")));
});

test("content filter", () => {
  assert.ok(violatesGuidelines("this is bullshit"));
  assert.ok(!violatesGuidelines("Lovely ride from Hyderabad to Goa"));
  assert.strictEqual(cleanText("  a   b \n c ", 10), "a b c");
});
