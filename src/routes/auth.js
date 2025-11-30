const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const auth = require("../middleware/auth");
const { config } = require("../../config/config");

const router = express.Router();

// Register
router.post("/register", async (req, res) => {
  try {
    const { email, password, name } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const user = new User({ email, password, name });
    await user.save();

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.status(201).json({
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        jiraConnected: user.jiraConnected,
        githubConnected: user.githubConnected,
      },
      token,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        jiraConnected: user.jiraConnected,
        githubConnected: user.githubConnected,
      },
      token,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get current user
router.get("/me", auth, async (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      email: req.user.email,
      name: req.user.name,
      jiraConnected: req.user.jiraConnected,
      githubConnected: req.user.githubConnected,
    },
  });
});

// Connect JIRA
router.post("/connect/jira", auth, async (req, res) => {
  try {
    const { email, apiToken, baseUrl } = req.body;

    if (!email || !apiToken || !baseUrl) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    req.user.jiraCredentials = { email, apiToken, baseUrl };
    req.user.jiraConnected = true;
    await req.user.save();

    res.json({
      message: "JIRA connected successfully",
      jiraConnected: true,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Connect GitHub
router.post("/connect/github", auth, async (req, res) => {
  try {
    const { accessToken, username } = req.body;

    if (!accessToken) {
      return res.status(400).json({ error: "Missing access token" });
    }

    req.user.githubCredentials = { accessToken, username };
    req.user.githubConnected = true;
    await req.user.save();

    res.json({
      message: "GitHub connected successfully",
      githubConnected: true,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Disconnect JIRA
router.post("/disconnect/jira", auth, async (req, res) => {
  try {
    req.user.jiraCredentials = undefined;
    req.user.jiraConnected = false;
    await req.user.save();

    res.json({ message: "JIRA disconnected successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Disconnect GitHub
router.post("/disconnect/github", auth, async (req, res) => {
  try {
    req.user.githubCredentials = undefined;
    req.user.githubConnected = false;
    await req.user.save();

    res.json({ message: "GitHub disconnected successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
