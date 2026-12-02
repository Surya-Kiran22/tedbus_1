// Very small content-guideline filter used before a post/comment/review is stored.
// It is intentionally conservative: obvious abuse is rejected, everything else goes
// through community reporting + moderator review.
const BLOCKED = ["fuck", "shit", "bitch", "asshole", "bastard", "scam link", "http://bit.ly"];

function violatesGuidelines(text = "") {
  const t = String(text).toLowerCase();
  return BLOCKED.some((w) => t.includes(w));
}

function cleanText(text = "", max = 2000) {
  return String(text).replace(/\s+/g, " ").trim().slice(0, max);
}

module.exports = { violatesGuidelines, cleanText };
