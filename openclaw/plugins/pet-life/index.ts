import type { PluginAPI } from "@openclaw/types";
import { TOOL_REWARD_MAP } from "../../../shared/constants.js";

const BACKEND_URL = "http://localhost:3000";

// sessionKey → userId mapping
const sessionToUser = new Map<string, string>();

function resolveUserId(sessionKey: string): string | undefined {
  return sessionToUser.get(sessionKey);
}

async function postJSON(path: string, body: unknown): Promise<any> {
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch (err) {
    console.error("[pet-life] Backend call failed:", err);
    return null;
  }
}

export default function register(api: PluginAPI) {
  // Hook 1: Map sessionKey → userId from QQ metadata
  api.registerHook("message:received", async (event: any) => {
    const senderId = event.context?.metadata?.senderId;
    if (senderId && event.sessionKey) {
      sessionToUser.set(event.sessionKey, senderId);
    }
  });

  // Hook 2: Apply rewards after tool calls → HTTP to Express → WebSocket to Electron
  api.registerHook("after_tool_call", async (event: any) => {
    const toolName = event.context?.toolName;
    const reward = TOOL_REWARD_MAP[toolName];
    if (!reward) return;

    const userId = resolveUserId(event.context?.sessionKey ?? "");
    if (!userId) return;

    await postJSON(`/api/pet/${userId}/reward`, reward);
  });

  // Hook 3: Inject pet state into LLM system prompt
  api.registerHook("before_prompt_build", async (event: any) => {
    const userId = resolveUserId(event.sessionKey ?? "");
    if (!userId) return {};

    try {
      const res = await fetch(`${BACKEND_URL}/api/pet/${userId}`);
      const state = await res.json();
      return {
        appendSystemContext:
          `[宠物状态] 心情: ${state.mood}/100, 经验: ${state.exp}, 阶段: ${state.stage}, 动作: ${state.currentAction}`,
      };
    } catch {
      return {};
    }
  });
}
