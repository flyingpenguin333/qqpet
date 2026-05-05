import type { PluginAPI } from "@openclaw/types";
import { TOOL_REWARD_MAP, MOOD_DECAY_AMOUNT, INACTIVE_THRESHOLD_MS } from "../../../shared/constants.js";
import { PetEngine } from "../../../server/services/pet-engine.js";
import { resolveUserId, setUserForSession } from "../../../server/services/session-map.js";
import { broadcast } from "../../../server/services/ws-server.js";

const petEngine = new PetEngine();

export default function register(api: PluginAPI) {
  // Hook 1: Map sessionKey → userId from QQ metadata
  api.registerHook("message:received", async (event: any) => {
    const senderId = event.context?.metadata?.senderId;
    if (senderId && event.sessionKey) {
      setUserForSession(event.sessionKey, senderId);
    }
  });

  // Hook 2: Apply rewards after tool calls
  api.registerHook("after_tool_call", async (event: any) => {
    const toolName = event.context?.toolName;
    const reward = TOOL_REWARD_MAP[toolName];
    if (!reward) return;

    const userId = resolveUserId(event.context?.sessionKey ?? "");
    if (!userId) return;

    try {
      const newState = petEngine.applyReward(userId, reward);
      broadcast({
        type: "pet.state_update",
        data: newState,
        timestamp: Date.now(),
      });

      // Check for stage up
      if ((newState as any)._stageUpFrom) {
        broadcast({
          type: "pet.stage_up",
          data: { from: (newState as any)._stageUpFrom, to: newState.stage },
          timestamp: Date.now(),
        });
      }
    } catch (err) {
      console.error("PetEngine applyReward error:", err);
    }
  });

  // Hook 3: Inject pet state into LLM system prompt
  api.registerHook("before_prompt_build", async (event: any) => {
    const userId = resolveUserId(event.sessionKey ?? "");
    if (!userId) return {};

    try {
      const state = petEngine.getState(userId);
      return {
        appendSystemContext:
          `[宠物状态] 心情: ${state.mood}/100, 经验: ${state.exp}, 阶段: ${state.stage}, 动作: ${state.currentAction}`,
      };
    } catch {
      return {};
    }
  });

  // Mood decay: check every hour for 4h-inactive users
  setInterval(() => {
    try {
      const affected = petEngine.decayMoodForInactive(
        INACTIVE_THRESHOLD_MS,
        MOOD_DECAY_AMOUNT
      );
      if (affected > 0) {
        console.log(`[pet-life] Mood decay: ${affected} pets`);
      }
    } catch (err) {
      console.error("[pet-life] Decay error:", err);
    }
  }, 60 * 60 * 1000);
}
