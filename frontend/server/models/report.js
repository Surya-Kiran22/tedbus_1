const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const reportSchema = new Schema(
  {
    targetType: { type: String, enum: ["post", "comment", "review"], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true, index: true },
    reporter: { type: Schema.Types.ObjectId, ref: "Customers", required: true },
    reason: { type: String, required: true, maxlength: 300 },
    status: { type: String, enum: ["open", "actioned", "dismissed"], default: "open", index: true },
    resolution: { type: String },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "Customers" },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

// One user can report the same item only once
reportSchema.index({ targetType: 1, targetId: 1, reporter: 1 }, { unique: true });

module.exports = mongoose.model("Reports", reportSchema);
