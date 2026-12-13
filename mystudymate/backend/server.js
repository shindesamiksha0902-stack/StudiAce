// Load environment variables from backend/.env into process.env
require("dotenv").config();

const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const aiRoutes = require("./routes/ai");

const app = express();
const PORT = process.env.PORT || 3001;

// Allow requests from localhost:3000 in dev and FRONTEND_URL in production
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
  })
);

// Parse incoming JSON bodies (10mb limit for large note trees)
app.use(express.json({ limit: "10mb" }));

// Health check endpoint to verify the server is alive
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

// Mount all AI routes under /api/ai
app.use("/api/ai", aiRoutes);

// In production (e.g. Render), serve the built React frontend if present
const frontendBuildPath = path.join(__dirname, "..", "frontend", "build");
if (fs.existsSync(path.join(frontendBuildPath, "index.html"))) {
  app.use(express.static(frontendBuildPath));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(frontendBuildPath, "index.html"));
  });
}

// Start the Express server
app.listen(PORT, () => {
  console.log(`MyStudyMate backend running on http://localhost:${PORT}`);
});
