import { getDb } from "./db.js";
import { STAGE_THRESHOLDS } from "../../shared/constants.js";
import type { PetStage, PetState, Reward } from "../../shared/types.js";

const INITIAL_MOOD = 50;
const INITIAL_EXP = 0;

export class PetEngine {
  ensureUser(userId: string): void {
    const db = getDb();
    const row = db.prepare("SELECT id FROM users WHERE id = ?").get(userId);
    if (!row) {
      db.prepare(
        "INSERT INTO users (id) VALUES (?)"
      ).run(userId);
      db.prepare(
        `INSERT INTO pet_states (user_id, mood, exp, stage, current_action)
         VALUES (?, ?, ?, 'egg', 'idle')`
      ).run(userId, INITIAL_MOOD, INITIAL_EXP);
    }
  }

  getState(userId: string): PetState {
    this.ensureUser(userId);
    const db = getDb();
    const row = db.prepare("SELECT * FROM pet_states WHERE user_id = ?").get(userId) as any;
    return {
      userId: row.user_id,
      mood: row.mood,
      exp: row.exp,
      stage: row.stage,
      currentAction: row.current_action,
      lastActiveAt: row.last_active_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  applyReward(userId: string, reward: Reward): PetState {
    this.ensureUser(userId);
    const db = getDb();

    const current = db.prepare("SELECT mood, exp FROM pet_states WHERE user_id = ?").get(userId) as any;

    const newMood = Math.max(0, Math.min(100, current.mood + reward.mood));
    const newExp = Math.max(0, current.exp + reward.exp);
    const oldStage = this.expToStage(current.exp);
    const newStage = this.expToStage(newExp);
    const now = Date.now();

    db.prepare(
      `UPDATE pet_states
       SET mood = ?, exp = ?, stage = ?, current_action = 'idle',
           last_active_at = ?, updated_at = ?
       WHERE user_id = ?`
    ).run(newMood, newExp, newStage, now, now, userId);

    const state = this.getState(userId);

    if (oldStage !== newStage) {
      return { ...state, _stageUpFrom: oldStage } as PetState & { _stageUpFrom: PetStage };
    }

    return state;
  }

  setAction(userId: string, action: string): void {
    const db = getDb();
    const now = Date.now();
    db.prepare(
      `UPDATE pet_states SET current_action = ?, updated_at = ? WHERE user_id = ?`
    ).run(action, now, userId);
  }

  decayMoodForInactive(thresholdMs: number, decayAmount: number): number {
    const db = getDb();
    const cutoff = Date.now() - thresholdMs;
    const result = db.prepare(
      `UPDATE pet_states
       SET mood = MAX(0, mood - ?), updated_at = ?
       WHERE last_active_at < ? AND mood > 0`
    ).run(decayAmount, Date.now(), cutoff);
    return result.changes;
  }

  private expToStage(exp: number): PetStage {
    let stage: PetStage = "egg";
    for (const t of STAGE_THRESHOLDS) {
      if (exp >= t.minExp) stage = t.stage;
    }
    return stage;
  }
}

export const petEngine = new PetEngine();
