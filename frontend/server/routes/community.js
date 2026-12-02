const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const config = require("../config");
const Post = require("../models/post");
const Comment = require("../models/comment");
const Report = require("../models/report");
const Review = require("../models/review");
const Customer = require("../models/customer");
const { requireAuth, requireVerified, requireAdmin, optionalAuth } = require("../middleware/auth");
const { violatesGuidelines, cleanText } = require("../utils/contentFilter");

const router = express.Router();
const MAX_IMAGE_CHARS = 700 * 1024; // ~500 KB image as a base64 data URL
const authorFields = "name profilePicture verified";

const isId = (v) => /^[a-f0-9]{24}$/i.test(String(v));
const recompute = (p) => {
  p.likeCount = p.likes.length;
  p.engagement = p.likeCount + 2 * p.commentCount;
};

// Models for the three reportable kinds (reviews share the same moderation queue).
const MODELS = { post: Post, comment: Comment, review: Review };
const HIDDEN = { post: "hidden", comment: "hidden", review: "hidden" };

// ---------- feed ----------
router.get(
  "/community/posts",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { forum, sort = "recent", q, author, page = 1 } = req.query;
    const filter = { status: "active" };
    if (forum) filter.forum = forum;
    if (author && isId(author)) filter.author = author;
    if (q) filter.$text = { $search: String(q).slice(0, 80) };
    const sortBy = sort === "popular" ? { engagement: -1, createdAt: -1 } : { createdAt: -1 };
    const limit = 10;
    const skip = (Math.max(1, Number(page)) - 1) * limit;
    const [posts, total] = await Promise.all([
      Post.find(filter).sort(sortBy).skip(skip).limit(limit).populate("author", authorFields).lean(),
      Post.countDocuments(filter),
    ]);
    const uid = req.user && String(req.user._id);
    res.json({
      total,
      page: Number(page),
      pages: Math.ceil(total / limit),
      posts: posts.map((p) => ({ ...p, likes: undefined, likedByMe: Boolean(uid && p.likes.some((l) => String(l) === uid)), image: p.image })),
    });
  })
);

router.get(
  "/community/popular",
  asyncHandler(async (req, res) => {
    const posts = await Post.find({ status: "active", engagement: { $gt: 0 } }).sort({ engagement: -1 }).limit(5).populate("author", authorFields).select("-likes -image").lean();
    res.json({ posts });
  })
);

router.get(
  "/community/forums",
  asyncHandler(async (req, res) => {
    const counts = await Post.aggregate([{ $match: { status: "active" } }, { $group: { _id: "$forum", count: { $sum: 1 } } }]);
    const map = Object.fromEntries(counts.map((c) => [c._id, c.count]));
    res.json({ forums: Post.FORUMS.map((f) => ({ id: f, posts: map[f] || 0 })) });
  })
);

router.get(
  "/community/posts/:id",
  optionalAuth,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Post not found" });
    const post = await Post.findOne({ _id: req.params.id, status: "active" }).populate("author", authorFields).lean();
    if (!post) return res.status(404).json({ error: "Post not found" });
    const comments = await Comment.find({ post: post._id, status: "active" }).sort({ createdAt: 1 }).populate("author", authorFields).lean();
    const uid = req.user && String(req.user._id);
    res.json({ post: { ...post, likes: undefined, likedByMe: Boolean(uid && post.likes.some((l) => String(l) === uid)) }, comments });
  })
);

// ---------- create (verified only) ----------
router.post(
  "/community/posts",
  requireAuth,
  requireVerified,
  asyncHandler(async (req, res) => {
    const { forum, title, body, routeTag, image } = req.body || {};
    if (!Post.FORUMS.includes(forum)) return res.status(400).json({ error: "Choose a valid forum" });
    const t = cleanText(title, 140);
    const b = String(body || "").trim().slice(0, 4000);
    if (t.length < 3) return res.status(400).json({ error: "Title must be at least 3 characters" });
    if (b.length < 10) return res.status(400).json({ error: "Post must be at least 10 characters" });
    if (violatesGuidelines(`${t} ${b}`)) return res.status(422).json({ error: "Your post breaks the community guidelines" });
    if (image) {
      if (!/^data:image\/(png|jpe?g|webp);base64,/.test(image) || image.length > MAX_IMAGE_CHARS) {
        return res.status(400).json({ error: "Image must be a PNG/JPG/WebP under ~500 KB" });
      }
    }
    const post = await Post.create({ author: req.user._id, forum, title: t, body: b, routeTag: cleanText(routeTag, 80), image: image || undefined });
    res.status(201).json({ post });
  })
);

router.delete(
  "/community/posts/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Post not found" });
    const post = await Post.findById(req.params.id);
    if (!post || post.status === "removed") return res.status(404).json({ error: "Post not found" });
    if (String(post.author) !== String(req.user._id) && req.user.role !== "admin") return res.status(403).json({ error: "Not allowed" });
    post.status = "removed";
    await post.save();
    res.json({ ok: true });
  })
);

router.post(
  "/community/posts/:id/like",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Post not found" });
    const post = await Post.findOne({ _id: req.params.id, status: "active" });
    if (!post) return res.status(404).json({ error: "Post not found" });
    const uid = String(req.user._id);
    const has = post.likes.some((l) => String(l) === uid);
    post.likes = has ? post.likes.filter((l) => String(l) !== uid) : [...post.likes, req.user._id];
    recompute(post);
    await post.save();
    res.json({ liked: !has, likeCount: post.likeCount });
  })
);

router.post(
  "/community/posts/:id/comments",
  requireAuth,
  requireVerified,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Post not found" });
    const post = await Post.findOne({ _id: req.params.id, status: "active" });
    if (!post) return res.status(404).json({ error: "Post not found" });
    const text = cleanText(req.body && req.body.text, 1000);
    if (text.length < 2) return res.status(400).json({ error: "Comment is too short" });
    if (violatesGuidelines(text)) return res.status(422).json({ error: "Your comment breaks the community guidelines" });
    const comment = await Comment.create({ post: post._id, author: req.user._id, text });
    post.commentCount += 1;
    recompute(post);
    await post.save();
    await comment.populate("author", authorFields);
    res.status(201).json({ comment });
  })
);

// ---------- profile activity ----------
router.get(
  "/community/users/:id",
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "User not found" });
    const user = await Customer.findById(req.params.id).select("name profilePicture verified createdAt").lean();
    if (!user) return res.status(404).json({ error: "User not found" });
    const [posts, comments, reviews] = await Promise.all([
      Post.find({ author: user._id, status: "active" }).sort({ createdAt: -1 }).limit(20).select("-likes -image").lean(),
      Comment.find({ author: user._id, status: "active" }).sort({ createdAt: -1 }).limit(20).populate("post", "title").lean(),
      Review.find({ author: user._id, status: "visible" }).sort({ createdAt: -1 }).limit(10).lean(),
    ]);
    const likesReceived = posts.reduce((n, p) => n + (p.likeCount || 0), 0);
    res.json({ user, stats: { posts: posts.length, comments: comments.length, reviews: reviews.length, likesReceived }, posts, comments, reviews });
  })
);

// ---------- reporting + moderation (posts, comments, reviews) ----------
router.post(
  "/reports",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { targetType, targetId, reason } = req.body || {};
    const Model = MODELS[targetType];
    if (!Model || !isId(targetId)) return res.status(400).json({ error: "Invalid report target" });
    const r = cleanText(reason, 300);
    if (r.length < 3) return res.status(400).json({ error: "Please tell us why you are reporting this" });
    const target = await Model.findById(targetId);
    if (!target) return res.status(404).json({ error: "Content not found" });
    if (String(target.author) === String(req.user._id)) return res.status(400).json({ error: "You cannot report your own content" });
    try {
      await Report.create({ targetType, targetId, reporter: req.user._id, reason: r });
    } catch (e) {
      if (e.code === 11000) return res.status(409).json({ error: "You already reported this" });
      throw e;
    }
    target.reportCount += 1;
    // Reported several times => hidden automatically until a moderator reviews it.
    const live = target.status === "active" || target.status === "visible";
    if (live && target.reportCount >= config.reportHideThreshold) target.status = HIDDEN[targetType];
    await target.save();
    res.status(201).json({ ok: true, hidden: target.status === "hidden" });
  })
);

router.get(
  "/moderation/reports",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const status = req.query.status || "open";
    const reports = await Report.find({ status }).sort({ createdAt: -1 }).limit(100).populate("reporter", "name").lean();
    const withTarget = await Promise.all(
      reports.map(async (r) => {
        const t = await MODELS[r.targetType].findById(r.targetId).select("title body text status reportCount").lean();
        return { ...r, target: t || null };
      })
    );
    res.json({ reports: withTarget });
  })
);

// action: "remove" | "restore" | "dismiss"
router.post(
  "/moderation/reports/:id",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ error: "Report not found" });
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ error: "Report not found" });
    const { action } = req.body || {};
    if (!["remove", "restore", "dismiss"].includes(action)) return res.status(400).json({ error: "Invalid action" });
    const target = await MODELS[report.targetType].findById(report.targetId);
    if (target) {
      if (action === "remove") target.status = "removed";
      else {
        target.status = report.targetType === "review" ? "visible" : "active";
        target.reportCount = 0;
        await Report.updateMany({ targetType: report.targetType, targetId: report.targetId, status: "open" }, { status: "dismissed", resolvedBy: req.user._id, resolvedAt: new Date(), resolution: action });
      }
      await target.save();
    }
    report.status = action === "remove" ? "actioned" : "dismissed";
    report.resolution = action;
    report.resolvedBy = req.user._id;
    report.resolvedAt = new Date();
    await report.save();
    res.json({ ok: true });
  })
);

module.exports = router;
