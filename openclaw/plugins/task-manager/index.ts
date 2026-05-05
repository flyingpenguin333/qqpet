import type { PluginAPI } from "@openclaw/types";
import { v4 as uuid } from "uuid";
import { getDb } from "../../../server/services/db.js";
import { resolveUserId } from "../../../server/services/session-map.js";
import { broadcast } from "../../../server/services/ws-server.js";

export default function register(api: PluginAPI) {
  api.registerTool({
    name: "task_add",
    description: "添加一个新任务到日程。可以从自然语言中解析出标题和截止时间。",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "任务标题" },
        deadline: { type: "integer", description: "截止时间 (Unix timestamp ms)，可选" },
        description: { type: "string", description: "任务描述，可选" },
      },
      required: ["title"],
    },
    async execute(_id: string, params: Record<string, any>) {
      const userId = resolveUserId(_id);
      const taskId = uuid();
      const db = getDb();

      db.prepare(
        `INSERT INTO tasks (id, user_id, title, description, deadline, source)
         VALUES (?, ?, ?, ?, ?, 'qq')`
      ).run(taskId, userId, params.title, params.description ?? null, params.deadline ?? null);

      broadcast({
        type: "task.update",
        data: { action: "added", taskId, title: params.title },
        timestamp: Date.now(),
      });

      return {
        content: [{ type: "text", text: `已添加任务「${params.title}」${params.deadline ? "，截止时间已设置" : ""}` }],
      };
    },
  });

  api.registerTool({
    name: "task_complete",
    description: "标记任务为已完成。完成任务会让宠物开心。",
    parameters: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "要完成的任务 ID" },
      },
      required: ["taskId"],
    },
    async execute(_id: string, params: Record<string, any>) {
      const userId = resolveUserId(_id);
      const db = getDb();

      const task = db.prepare("SELECT * FROM tasks WHERE id = ? AND user_id = ?").get(params.taskId, userId) as any;
      if (!task) {
        return {
          content: [{ type: "text", text: "找不到这个任务，确认一下 ID？" }],
        };
      }

      db.prepare("UPDATE tasks SET completed_at = ? WHERE id = ?").run(Date.now(), params.taskId);

      broadcast({
        type: "task.update",
        data: { action: "completed", taskId: params.taskId },
        timestamp: Date.now(),
      });

      return {
        content: [{ type: "text", text: `完成了「${task.title}」！虾虾为你开心 🎉` }],
      };
    },
  });

  api.registerTool({
    name: "task_list",
    description: "查询用户的任务列表。返回未完成的任务。",
    parameters: {
      type: "object",
      properties: {
        includeCompleted: { type: "boolean", description: "是否包含已完成的任务，默认 false" },
      },
    },
    async execute(_id: string, params: Record<string, any>) {
      const userId = resolveUserId(_id);
      const db = getDb();

      const tasks = params.includeCompleted
        ? db.prepare("SELECT * FROM tasks WHERE user_id = ? ORDER BY deadline ASC, created_at DESC").all(userId)
        : db.prepare("SELECT * FROM tasks WHERE user_id = ? AND completed_at IS NULL ORDER BY deadline ASC, created_at DESC").all(userId);

      if (tasks.length === 0) {
        return {
          content: [{ type: "text", text: "目前没有待办任务，添加一个吧！" }],
        };
      }

      const list = (tasks as any[]).map((t, i) => {
        const deadline = t.deadline ? ` (DDL: ${new Date(t.deadline).toLocaleString("zh-CN")})` : "";
        const done = t.completed_at ? " [完成]" : "";
        return `${i + 1}. ${t.title}${deadline}${done}`;
      }).join("\n");

      return {
        content: [{ type: "text", text: `你的任务：\n${list}` }],
      };
    },
  });
}
