import type { PluginAPI } from "@openclaw/types";
import { v4 as uuid } from "uuid";
import { getDb } from "../../../server/services/db.js";
import { resolveUserId } from "../../../server/services/session-map.js";
import { broadcast } from "../../../server/services/ws-server.js";
import { FOCUS_MIN_DURATION_MIN, FOCUS_MAX_DURATION_MIN } from "../../../shared/constants.js";

const activeTimers = new Map<string, NodeJS.Timeout>();
const activeProgressIntervals = new Map<string, NodeJS.Timeout>();

export default function register(api: PluginAPI) {
  api.registerTool({
    name: "focus_start",
    description: "开始一个专注计时会话。宠物会切换到陪伴模式。",
    parameters: {
      type: "object",
      properties: {
        durationMin: {
          type: "integer",
          description: `专注时长（分钟），${FOCUS_MIN_DURATION_MIN}-${FOCUS_MAX_DURATION_MIN}`,
          minimum: FOCUS_MIN_DURATION_MIN,
          maximum: FOCUS_MAX_DURATION_MIN,
        },
      },
      required: ["durationMin"],
    },
    async execute(_id: string, params: Record<string, any>) {
      const userId = resolveUserId(_id);
      const sessionId = uuid();
      const db = getDb();
      const now = Date.now();

      // Check for existing active session
      const existing = db.prepare(
        "SELECT id FROM focus_sessions WHERE user_id = ? AND status = 'active'"
      ).get(userId) as any;

      if (existing) {
        return {
          content: [{ type: "text", text: "你已经在专注中了！先完成当前的吧。" }],
        };
      }

      // Persist to DB immediately
      db.prepare(
        `INSERT INTO focus_sessions (id, user_id, duration_min, started_at, status)
         VALUES (?, ?, ?, ?, 'active')`
      ).run(sessionId, userId, params.durationMin, now);

      const durationMs = params.durationMin * 60 * 1000;

      // Progress push every second
      const progressInterval = setInterval(() => {
        const elapsed = Date.now() - now;
        broadcast({
          type: "focus.progress",
          data: { sessionId, elapsed, durationMs, remainingMs: Math.max(0, durationMs - elapsed) },
          timestamp: Date.now(),
        });
      }, 1000);
      activeProgressIntervals.set(sessionId, progressInterval);

      // Completion timer
      const timer = setTimeout(async () => {
        clearInterval(progressInterval);
        activeTimers.delete(sessionId);
        activeProgressIntervals.delete(sessionId);

        db.prepare(
          `UPDATE focus_sessions SET status = 'completed', ended_at = ?, completed_min = ? WHERE id = ?`
        ).run(Date.now(), params.durationMin, sessionId);

        broadcast({
          type: "focus.completed",
          data: { sessionId, durationMin: params.durationMin, reward: { mood: 10, exp: 30 } },
          timestamp: Date.now(),
        });
      }, durationMs);

      activeTimers.set(sessionId, timer);

      return {
        content: [{ type: "text", text: `开始专注 ${params.durationMin} 分钟！虾虾陪你一起加油 💪` }],
      };
    },
  });

  api.registerTool({
    name: "focus_stop",
    description: "中途停止专注。会按已完成的时长给部分奖励。",
    parameters: {
      type: "object",
      properties: {},
    },
    async execute(_id: string, params: Record<string, any>) {
      const userId = resolveUserId(_id);
      const db = getDb();

      const session = db.prepare(
        "SELECT * FROM focus_sessions WHERE user_id = ? AND status = 'active'"
      ).get(userId) as any;

      if (!session) {
        return {
          content: [{ type: "text", text: "没有进行中的专注会话。" }],
        };
      }

      // Clean up timers
      const timer = activeTimers.get(session.id);
      const progressInterval = activeProgressIntervals.get(session.id);
      if (timer) { clearTimeout(timer); activeTimers.delete(session.id); }
      if (progressInterval) { clearInterval(progressInterval); activeProgressIntervals.delete(session.id); }

      const elapsed = Date.now() - session.started_at;
      const completedMin = Math.floor(elapsed / 60000);

      db.prepare(
        `UPDATE focus_sessions SET status = 'stopped', ended_at = ?, completed_min = ? WHERE id = ?`
      ).run(Date.now(), completedMin, session.id);

      broadcast({
        type: "focus.completed",
        data: { sessionId: session.id, durationMin: session.duration_min, completedMin, stopped: true },
        timestamp: Date.now(),
      });

      return {
        content: [{ type: "text", text: `专注已停止，坚持了 ${completedMin} 分钟。` }],
      };
    },
  });

  api.registerTool({
    name: "focus_status",
    description: "查询当前专注会话的进度。",
    parameters: { type: "object", properties: {} },
    async execute(_id: string) {
      const userId = resolveUserId(_id);
      const db = getDb();

      const session = db.prepare(
        "SELECT * FROM focus_sessions WHERE user_id = ? AND status = 'active'"
      ).get(userId) as any;

      if (!session) {
        return {
          content: [{ type: "text", text: "没有进行中的专注会话。" }],
        };
      }

      const elapsed = Date.now() - session.started_at;
      const remaining = Math.max(0, session.duration_min * 60000 - elapsed);
      const remainingMin = Math.ceil(remaining / 60000);

      return {
        content: [{ type: "text", text: `专注中，还剩 ${remainingMin} 分钟。` }],
      };
    },
  });

  // Restore active sessions on startup
  restoreActiveSessions();
}

function restoreActiveSessions() {
  try {
    const db = getDb();
    const sessions = db.prepare(
      "SELECT * FROM focus_sessions WHERE status = 'active'"
    ).all() as any[];

    for (const session of sessions) {
      const elapsed = Date.now() - session.started_at;
      const durationMs = session.duration_min * 60000;
      const remaining = durationMs - elapsed;

      if (remaining <= 0) {
        // Already completed during downtime
        db.prepare(
          `UPDATE focus_sessions SET status = 'completed', ended_at = ?, completed_min = ? WHERE id = ?`
        ).run(Date.now(), session.duration_min, session.id);
        continue;
      }

      // Restore timer
      const progressInterval = setInterval(() => {
        const e = Date.now() - session.started_at;
        broadcast({
          type: "focus.progress",
          data: { sessionId: session.id, elapsed: e, durationMs, remainingMs: Math.max(0, durationMs - e) },
          timestamp: Date.now(),
        });
      }, 1000);
      activeProgressIntervals.set(session.id, progressInterval);

      const timer = setTimeout(() => {
        clearInterval(progressInterval);
        activeTimers.delete(session.id);
        activeProgressIntervals.delete(session.id);

        db.prepare(
          `UPDATE focus_sessions SET status = 'completed', ended_at = ?, completed_min = ? WHERE id = ?`
        ).run(Date.now(), session.duration_min, session.id);

        broadcast({
          type: "focus.completed",
          data: { sessionId: session.id, durationMin: session.duration_min, reward: { mood: 10, exp: 30 } },
          timestamp: Date.now(),
        });
      }, remaining);

      activeTimers.set(session.id, timer);
      console.log(`[focus-timer] Restored session ${session.id}, ${Math.ceil(remaining / 60000)} min remaining`);
    }
  } catch (err) {
    console.error("[focus-timer] Restore error:", err);
  }
}
