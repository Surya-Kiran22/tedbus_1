const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const point = new Schema(
  { label: { type: String, required: true }, lat: { type: Number, required: true }, lng: { type: Number, required: true } },
  { _id: false }
);

const savedRouteSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "Customers", required: true, index: true },
    name: { type: String, required: true, maxlength: 80 },
    start: { type: point, required: true },
    end: { type: point, required: true },
    waypoints: { type: [point], default: [] },
    lastDistanceKm: Number,
    lastDurationMin: Number,
  },
  { timestamps: true }
);

module.exports = mongoose.model("SavedRoutes", savedRouteSchema);
