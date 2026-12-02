const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const config = require("./config");

const app = express();

// CORS: only the configured front-end origins (plus localhost in development).
const origins = config.clientOrigins.length ? config.clientOrigins : ["http://localhost:4200"];
app.use(
  cors({
    origin(origin, cb) {
      // no Origin header = curl / server-to-server / same-origin
      if (!origin || origins.includes(origin)) return cb(null, true);
      const err = new Error(`Origin ${origin} is not allowed`);
      err.status = 403;
      return cb(err);
    },
  })
);
// Posts carry one compressed photo as a data URL, so allow a slightly larger JSON body.
app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => res.send("Hello, TedBus API is working"));
app.get("/health", (req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));

app.use(require("./routes/auth"));
app.use(require("./routes/booking"));
app.use(require("./routes/route"));
app.use(require("./routes/community"));
app.use(require("./routes/reviews"));
app.use(require("./routes/notifications"));
app.use(require("./routes/planner"));

// Central error handler: never leak stack traces to the client.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("[error]", err.message);
  const status = err.status || (err.name === "ValidationError" ? 400 : 500);
  res.status(status).json({ error: status === 500 ? "Internal server error" : err.message });
});

async function start() {
  if (!config.mongoUri) {
    console.error("MONGODB_URI is not set. Copy .env.example to .env and fill it in.");
    process.exit(1);
  }
  await mongoose.connect(config.mongoUri);
  console.log("MongoDB connected");
  require("./services/jobs").startJobs();
  app.listen(config.port, () => console.log(`TedBus API listening on port ${config.port}`));
}

if (require.main === module) {
  start().catch((err) => {
    console.error("Failed to start:", err.message);
    process.exit(1);
  });
}

module.exports = app;
