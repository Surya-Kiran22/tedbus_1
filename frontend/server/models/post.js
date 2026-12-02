const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const FORUMS = ["stories", "routes", "destinations", "travel-advice"];

const postSchema = new Schema(
  {
    author: { type: Schema.Types.ObjectId, ref: "Customers", required: true, index: true },
    forum: { type: String, enum: FORUMS, required: true, index: true },
    title: { type: String, required: true, maxlength: 140 },
    body: { type: String, required: true, maxlength: 4000 },
    routeTag: { type: String, maxlength: 80 }, // e.g. "Chennai → Goa"
    // A single compressed photo stored as a data URL (validated size/type in controller)
    image: { type: String },
    likes: [{ type: Schema.Types.ObjectId, ref: "Customers" }],
    likeCount: { type: Number, default: 0 },
    commentCount: { type: Number, default: 0 },
    // likes + 2*comments: used to surface popular / highly engaged content
    engagement: { type: Number, default: 0, index: true },
    status: { type: String, enum: ["active", "hidden", "removed"], default: "active", index: true },
    reportCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

postSchema.index({ title: "text", body: "text" });

module.exports = mongoose.model("Posts", postSchema);
module.exports.FORUMS = FORUMS;
