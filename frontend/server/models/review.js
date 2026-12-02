const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const reviewSchema = new Schema(
  {
    author: { type: Schema.Types.ObjectId, ref: "Customers", required: true, index: true },
    route: { type: Schema.Types.ObjectId, ref: "Routes", required: true, index: true },
    bus: { type: Schema.Types.ObjectId, ref: "Buses" },
    // unique => one review per journey (booking)
    booking: { type: Schema.Types.ObjectId, ref: "Bookings", required: true, unique: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true, maxlength: 1000 },
    upvotes: [{ type: Schema.Types.ObjectId, ref: "Customers" }],
    upvoteCount: { type: Number, default: 0 },
    status: { type: String, enum: ["visible", "hidden", "removed"], default: "visible", index: true },
    reportCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Reviews", reviewSchema);
