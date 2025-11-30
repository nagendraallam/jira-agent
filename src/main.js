const express = require("express");
const cors = require("cors");
const path = require("path");
const mongoose = require("mongoose");
const { config, validateConfig } = require("../config/config");
const QueryProcessor = require("./query-processor");
const authRoutes = require("./routes/auth");
const auth = require("./middleware/auth");

// Validate configuration before starting
if (!validateConfig()) {
  console.error(
    "Configuration validation failed. Please set up your .env file."
  );
  console.error("Copy .env.example to .env and fill in your API credentials.");
  process.exit(1);
}

// Connect to MongoDB
mongoose
  .connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/team-activity-monitor"
  )
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

// Initialize Express app
const app = express();
const port = config.server.port;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

// Auth routes
app.use("/api/auth", authRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    services: {
      jira: !!config.jira.apiToken,
      github: !!config.github.token,
      openai: !!config.openai.apiKey,
    },
  });
});

app.post("/api/query", auth, async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || typeof query !== "string" || query.trim().length === 0) {
      return res.status(400).json({
        error: "Please provide a valid query",
      });
    }

    // Check if user has connected accounts
    if (!req.user.jiraConnected && !req.user.githubConnected) {
      return res.status(400).json({
        error:
          "Please connect at least one account (JIRA or GitHub) to use this feature",
      });
    }

    console.log(`Query received: "${query}" from user: ${req.user.email}`);

    // Create user-specific query processor with their credentials
    const userCredentials = {
      jira: req.user.jiraConnected ? req.user.jiraCredentials : null,
      github: req.user.githubConnected ? req.user.githubCredentials : null,
    };

    const queryProcessor = new QueryProcessor(userCredentials);
    const result = await queryProcessor.processQuery(query);

    if (result.success) {
      console.log("Query processed successfully");
      res.json({
        success: true,
        response: result.response,
        meta: {
          iterations: result.iterations,
          fallback: result.fallback || false,
        },
      });
    } else {
      console.log("Query processing failed");
      res.json({
        success: false,
        response: result.response,
        meta: {
          iterations: result.iterations,
        },
      });
    }
  } catch (error) {
    console.error("Error processing query:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/jira/user/:username", auth, async (req, res) => {
  try {
    if (!req.user.jiraConnected) {
      return res.status(400).json({ error: "JIRA not connected" });
    }

    const { username } = req.params;
    const UserJiraClient = require("./services/user-jira-client");
    const jiraClient = new UserJiraClient(req.user.jiraCredentials);
    const data = await jiraClient.getUserActivity(username);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/github/user/:username", auth, async (req, res) => {
  try {
    if (!req.user.githubConnected) {
      return res.status(400).json({ error: "GitHub not connected" });
    }

    const { username } = req.params;
    const UserGitHubClient = require("./services/user-github-client");
    const githubClient = new UserGitHubClient(req.user.githubCredentials);
    const data = await githubClient.getUserActivity(username);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve index.html for root route
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

// Start server
app.listen(port, () => {
  console.log("Team Activity Monitor is running");
  console.log(`Server: http://localhost:${port}`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("Shutting down gracefully");
  process.exit(0);
});

process.on("SIGINT", () => {
  console.log("Shutting down gracefully");
  process.exit(0);
});
