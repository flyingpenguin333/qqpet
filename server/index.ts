import express from "express";
import { startWebSocket, broadcast } from "./services/ws-server.js";
import { initDatabase } from "./services/db-init.js";
import { petEngine } from "./services/pet-engine.js";
import { MOOD_DECAY_AMOUNT, MOOD_DECAY_INTERVAL_MS, INACTIVE_THRESHOLD_MS } from "../shared/constants.js";
import type { WsMessage } from "../shared/types.js";

const HTTP_PORT = 3000;
const WS_PORT = 3001;

// Init database
initDatabase();

// Start WebSocket
startWebSocket(WS_PORT);

// Express server
const app = express();
app.use(express.json());

// CORS for Electron
app.use((_req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  next();
});

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: Date.now() });
});

// Pet state
app.get("/api/pet/:userId", (req, res) => {
  const state = petEngine.getState(req.params.userId);
  res.json(state);
});

// Mood decay scheduler
setInterval(() => {
  const affected = petEngine.decayMoodForInactive(INACTIVE_THRESHOLD_MS, MOOD_DECAY_AMOUNT);
  if (affected > 0) {
    console.log(`Mood decay: ${affected} pets affected (-${MOOD_DECAY_AMOUNT})`);
  }
}, MOOD_DECAY_INTERVAL_MS);

app.listen(HTTP_PORT, () => {
  console.log(`HTTP server listening on http://localhost:${HTTP_PORT}`);
});
