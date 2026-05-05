import express from "express";
import { startWebSocket, broadcast } from "./services/ws-server.js";
import { initDatabase } from "./services/db-init.js";
import { petEngine } from "./services/pet-engine.js";
import { MOOD_DECAY_AMOUNT, MOOD_DECAY_INTERVAL_MS, INACTIVE_THRESHOLD_MS } from "../shared/constants.js";
import type { PetStage, Reward, WsMessage } from "../shared/types.js";

const HTTP_PORT = 3000;
const WS_PORT = 3001;

// Init database
initDatabase();

// Start WebSocket
startWebSocket(WS_PORT);

// Express server
const app = express();
app.use(express.json());

// CORS for Electron + OpenClaw plugins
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

// Apply reward (called by OpenClaw plugin after tool execution)
app.post("/api/pet/:userId/reward", (req, res) => {
  const { userId } = req.params;
  const reward: Reward = req.body;

  if (typeof reward.mood !== "number" || typeof reward.exp !== "number") {
    res.status(400).json({ error: "Invalid reward format" });
    return;
  }

  const newState = petEngine.applyReward(userId, reward);
  broadcast({
    type: "pet.state_update",
    data: newState,
    timestamp: Date.now(),
  });

  if ((newState as any)._stageUpFrom) {
    broadcast({
      type: "pet.stage_up",
      data: { from: (newState as any)._stageUpFrom, to: newState.stage },
      timestamp: Date.now(),
    });
  }

  res.json(newState);
});

// Set pet action
app.post("/api/pet/:userId/action", (req, res) => {
  const { userId } = req.params;
  const { action } = req.body;
  petEngine.setAction(userId, action);
  broadcast({
    type: "pet.action",
    data: action,
    timestamp: Date.now(),
  });
  res.json({ ok: true });
});

// Generic broadcast (called by plugins for focus/sim events)
app.post("/api/broadcast", (req, res) => {
  const msg: WsMessage = req.body;
  broadcast(msg);
  res.json({ ok: true });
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
  console.log(`WebSocket server listening on ws://localhost:${WS_PORT}`);
});
