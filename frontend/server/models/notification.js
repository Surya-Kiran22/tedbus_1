const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const channelSchema = new Schema(
  {
    channel: { type: String, enum: ["email", "push", "inapp"], required: true },
    status: { type: String, enum: ["pending", "sent", "failed", "skipped"], default: "pending" },
    attempts: { type: Number, default: 0 },
    lastError: { type: String },
    lastAttemptAt: { type: Date },
    nextRetryAt: { type: Date },
    deliveredAt: { type: Date },
  },
  { _id: false }
);

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "Customers", required: true, index: true },
    type: {
      type: String,
      enum: ["booking_confirmed", "booking_cancelled", "schedule_change", "journey_reminder", "promotion", "test"],
      required: true,
    },
    language: { type: String, default: "en" },
    title: { type: String, required: true },
    message: { type: String, required: true },
    meta: { type: Schema.Types.Mixed },
    channels: [channelSchema],
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ "channels.status": 1, "channels.nextRetryAt": 1 });

module.exports = mongoose.model("Notifications", notificationSchema);
