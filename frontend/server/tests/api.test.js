// HTTP-level tests that need no database: auth guards, validation and CORS.
process.env.MONGODB_URI = "mongodb://localhost/unused";
process.env.CLIENT_ORIGIN = "http://localhost:4200";
const test = require("node:test");
const assert = require("node:assert");
const jwt = require("../utils/jwt");
const config = require("../config");
const app = require("../index");

let server;
let base;
test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const call = (path, opts = {}) => fetch(base + path, opts);
const json = (body, extra = {}) => ({ method: "POST", headers: { "content-type": "application/json", ...extra }, body: JSON.stringify(body) });

test("health and root endpoints respond", async () => {
  assert.strictEqual((await call("/")).status, 200);
  assert.strictEqual((await call("/health")).status, 200);
});

test("protected endpoints reject anonymous visitors (401)", async () => {
  for (const [method, path] of [["GET", "/auth/me"], ["GET", "/notifications"], ["POST", "/community/posts"], ["POST", "/reviews"], ["POST", "/reports"], ["GET", "/booking/abc"], ["GET", "/planner/saved"], ["GET", "/moderation/reports"]]) {
    const res = await call(path, { method, headers: { "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined });
    assert.strictEqual(res.status, 401, `${method} ${path}`);
  }
});

test("a forged or expired token is rejected", async () => {
  const forged = jwt.sign({ sub: "507f1f77bcf86cd799439011" }, "wrong-secret", "1h");
  assert.strictEqual((await call("/auth/me", { headers: { Authorization: `Bearer ${forged}` } })).status, 401);
  const expired = jwt.sign({ sub: "507f1f77bcf86cd799439011" }, config.jwtSecret, "0s");
  assert.strictEqual((await call("/auth/me", { headers: { Authorization: `Bearer ${expired}` } })).status, 401);
});

test("route planner validates its input before calling any upstream service", async () => {
  assert.strictEqual((await call("/planner/route", json({ start: { lat: 1 } }))).status, 400);
  const tooMany = { start: { lat: 17, lng: 78 }, end: { lat: 13, lng: 80 }, waypoints: Array(9).fill({ lat: 15, lng: 79 }) };
  assert.strictEqual((await call("/planner/route", json(tooMany))).status, 400);
});

test("malformed ids are 404, not a crash", async () => {
  assert.strictEqual((await call("/community/posts/not-an-id")).status, 404);
  assert.strictEqual((await call("/routes/not-an-id/reviews")).status, 404);
});

test("CORS: unknown origins are refused, the configured origin is allowed", async () => {
  assert.strictEqual((await call("/", { headers: { Origin: "http://evil.example" } })).status, 403);
  const ok = await call("/", { headers: { Origin: "http://localhost:4200" } });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual(ok.headers.get("access-control-allow-origin"), "http://localhost:4200");
});

test("push config is reported as disabled when VAPID keys are absent", async () => {
  const body = await (await call("/notifications/config")).json();
  assert.strictEqual(body.pushEnabled, false);
});
