const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const customerSchema = new Schema(
  {
    name: { type: String, required: true },
    googleId: { type: String },
    age: { type: Number },
    gender: { type: String },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    dateOfBirth: { type: String },
    profilePicture: { type: String },

    // ---- Trust / verification (only verified users may post or review) ----
    verified: { type: Boolean, default: false },
    verifiedVia: { type: String, enum: ["google", "email", null], default: null },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    emailCode: {
      hash: String,
      expiresAt: Date,
      attempts: { type: Number, default: 0 },
    },

    // ---- Preferences that follow the user across devices ----
    language: { type: String, default: "en" },
    theme: { type: String, enum: ["light", "dark"], default: "light" },
    notificationPrefs: {
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      promotional: { type: Boolean, default: false },
    },
    pushSubscriptions: [
      {
        endpoint: { type: String, required: true },
        keys: { p256dh: String, auth: String },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Customers", customerSchema);
