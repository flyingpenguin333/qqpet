import type { PetStage, Reward } from "./types.js";

export const TOOL_REWARD_MAP: Record<string, Reward> = {
  task_complete:  { mood: 15, exp: 20 },
  focus_complete: { mood: 10, exp: 30 },
  sim_success:    { mood: 30, exp: 50 },
  sim_partial:    { mood: 5,  exp: 10 },
  sim_fail:       { mood: -10, exp: 0 },
};

export const STAGE_THRESHOLDS: { minExp: number; stage: PetStage }[] = [
  { minExp: 0,   stage: "egg" },
  { minExp: 100, stage: "larva" },
  { minExp: 300, stage: "teen" },
  { minExp: 600, stage: "adult" },
];

export const MOOD_DECAY_AMOUNT = 5;
export const MOOD_DECAY_INTERVAL_MS = 4 * 3600 * 1000; // 4 hours
export const INACTIVE_THRESHOLD_MS = 4 * 3600 * 1000;

export const QQ_PROACTIVE_DAILY_LIMIT = 45;

export const FOCUS_MIN_DURATION_MIN = 1;
export const FOCUS_MAX_DURATION_MIN = 480;
export const FOCUS_PARTIAL_REWARD_RATE = 0.5; // 50% reward per completed minute

export const MSG_PRIORITY = {
  stage_up: 0,
  task_deadline_1h: 1,
  focus_complete: 2,
  task_deadline_4h: 3,
  task_deadline_24h: 4,
} as const;
