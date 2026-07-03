const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const calendarService = require("../services/calendarService");

const router = express.Router();

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

// Public registration is for patients only. Doctors/Admins are created by an admin.
router.post("/register", async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: "name, email and password are required" });
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ message: "Email already registered" });

  const user = await User.create({ name, email, password, phone, role: "patient" });
  const token = signToken(user);
  res.status(201).json({ token, user: user.toSafeObject() });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: (email || "").toLowerCase() }).select("+password");
  if (!user || !(await user.comparePassword(password || ""))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }
  const token = signToken(user);
  res.json({ token, user: user.toSafeObject() });
});

router.get("/me", protect, async (req, res) => {
  res.json({ user: req.user.toSafeObject() });
});

router.put("/me", protect, async (req, res) => {
  const { name, email, currentPassword, newPassword } = req.body;
  if (!name?.trim() || !email?.trim() || !currentPassword) {
    return res.status(400).json({ message: "name, email and current password are required" });
  }
  if (newPassword && newPassword.length < 6) {
    return res.status(400).json({ message: "New password must be at least 6 characters" });
  }

  const user = await User.findById(req.user._id).select("+password");
  if (!user || !(await user.comparePassword(currentPassword))) {
    return res.status(400).json({ message: "Current password is incorrect" });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailOwner = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
  if (emailOwner) {
    return res.status(409).json({ message: "Email is already in use" });
  }

  user.name = name.trim();
  user.email = normalizedEmail;
  if (newPassword) user.password = newPassword;
  await user.save();

  res.json({ user: user.toSafeObject() });
});

// --- Google Calendar OAuth linking ---
router.get("/google", protect, (req, res) => {
  const url = calendarService.getAuthUrl(String(req.user._id));
  res.json({ url });
});

router.get("/google/callback", async (req, res) => {
  const { code, state } = req.query;
  try {
    await calendarService.exchangeCodeForTokens(code, state);
    res.send("<html><body>Google Calendar connected. You can close this tab.</body></html>");
  } catch (err) {
    res.status(500).send(`Failed to connect Google Calendar: ${err.message}`);
  }
});

module.exports = router;
