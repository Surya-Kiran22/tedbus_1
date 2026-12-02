const jwt = require("../utils/jwt");
const config = require("../config");
const Customer = require("../models/customer");

function signToken(user) {
  return jwt.sign({ sub: String(user._id), email: user.email }, config.jwtSecret, config.jwtExpiresIn);
}

// Loads the user from the Bearer token. Responds 401 when missing/invalid.
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: "Authentication required" });
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await Customer.findById(payload.sub);
    if (!user) return res.status(401).json({ error: "User no longer exists" });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// Only verified accounts (Google sign-in or confirmed email code) may create content.
function requireVerified(req, res, next) {
  if (!req.user || !req.user.verified) {
    return res.status(403).json({ error: "Only verified users can do this" });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Moderator access required" });
  }
  next();
}

// Like requireAuth but anonymous visitors are allowed (used for public reads that personalise when logged in).
async function optionalAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    if (header.startsWith("Bearer ")) {
      const payload = jwt.verify(header.slice(7), config.jwtSecret);
      req.user = await Customer.findById(payload.sub);
    }
  } catch (err) {
    req.user = undefined;
  }
  next();
}

module.exports = { signToken, requireAuth, requireVerified, requireAdmin, optionalAuth };
