const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const commentSchema = new Schema(
  {
    post: { type: Schema.Types.ObjectId, ref: "Posts", required: true, index: true },
    author: { type: Schema.Types.ObjectId, ref: "Customers", required: true, index: true },
    text: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ["active", "hidden", "removed"], default: "active" },
    reportCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Comments", commentSchema);
