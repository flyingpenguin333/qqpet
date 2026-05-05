import type { PluginAPI } from "@openclaw/types";
import { v4 as uuid } from "uuid";
import { getDb } from "../../../server/services/db.js";
import { resolveUserId } from "../../../server/services/session-map.js";
import { broadcast } from "../../../server/services/ws-server.js";
import { SIM_FALLBACK_TEMPLATES } from "./templates.js";

export default function register(api: PluginAPI) {
  api.registerTool({
    name: "sim_start",
    description: "开始拖延症推演。生成一个最小启动计划，让用户逐关选择继续或放弃。",
    parameters: {
      type: "object",
      properties: {
        taskTitle: { type: "string", description: "要完成的任务标题" },
        deadline: { type: "integer", description: "截止时间 (Unix ms)，可选" },
        freeText: { type: "string", description: "用户自由输入的补充说明，可选" },
      },
      required: ["taskTitle"],
    },
    async execute(_id: string, params: Record<string, any>) {
      const userId = resolveUserId(_id);
      const simId = uuid();
      const db = getDb();
      const now = Date.now();

      // Use fallback templates for now (LLM generation will be async later)
      const steps = generateFallbackSteps(params.taskTitle, params.freeText);

      db.prepare(
        `INSERT INTO simulations (id, user_id, task_title, deadline, free_text, steps_json, current_step, status)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'active')`
      ).run(simId, userId, params.taskTitle, params.deadline ?? null, params.freeText ?? null, JSON.stringify(steps));

      broadcast({
        type: "sim.started",
        data: { simId, steps, taskTitle: params.taskTitle },
        timestamp: Date.now(),
      });

      const stepList = steps.map((s: any, i: number) => `${i + 1}. ${s.checkpointName}`).join("\n");
      return {
        content: [{ type: "text", text: `推演开始！你的计划：\n${stepList}\n\n第一关：${steps[0].checkpointName}\n${steps[0].doScenario}\n\n选择：继续 or 放弃？` }],
      };
    },
  });

  api.registerTool({
    name: "sim_step_choose",
    description: "推演中选择继续或放弃当前步骤。",
    parameters: {
      type: "object",
      properties: {
        simId: { type: "string", description: "推演 ID" },
        choice: { type: "string", enum: ["continue", "giveup"], description: "继续 or 放弃" },
      },
      required: ["simId", "choice"],
    },
    async execute(_id: string, params: Record<string, any>) {
      const db = getDb();

      const sim = db.prepare("SELECT * FROM simulations WHERE id = ?").get(params.simId) as any;
      if (!sim || sim.status !== "active") {
        return { content: [{ type: "text", text: "找不到活跃的推演会话。" }] };
      }

      const steps = JSON.parse(sim.steps_json);
      const currentStep = sim.current_step;
      steps[currentStep].userChoice = params.choice;

      if (params.choice === "giveup") {
        db.prepare(
          `UPDATE simulations SET status = 'failed', steps_json = ? WHERE id = ?`
        ).run(JSON.stringify(steps), params.simId);

        broadcast({
          type: "sim.failed",
          data: { simId: params.simId, step: currentStep },
          timestamp: Date.now(),
        });

        return {
          content: [{ type: "text", text: `你放弃了...\n${steps[currentStep].giveupScenario}\n\n可以重新开始推演！` }],
        };
      }

      // Continue
      if (currentStep < steps.length - 1) {
        const nextStep = currentStep + 1;
        db.prepare(
          `UPDATE simulations SET current_step = ?, steps_json = ? WHERE id = ?`
        ).run(nextStep, JSON.stringify(steps), params.simId);

        broadcast({
          type: "sim.step",
          data: { simId: params.simId, step: nextStep, stepData: steps[nextStep] },
          timestamp: Date.now(),
        });

        return {
          content: [{ type: "text", text: `通过第 ${currentStep + 1} 关！\n\n第 ${nextStep + 1} 关：${steps[nextStep].checkpointName}\n${steps[nextStep].doScenario}\n\n选择：继续 or 放弃？` }],
        };
      }

      // All steps completed!
      db.prepare(
        `UPDATE simulations SET status = 'success', steps_json = ? WHERE id = ?`
      ).run(JSON.stringify(steps), params.simId);

      // Import successful steps as tasks
      for (const step of steps) {
        if (step.userChoice === "continue") {
          const taskId = uuid();
          db.prepare(
            `INSERT INTO tasks (id, user_id, title, source) VALUES (?, ?, ?, 'simulation')`
          ).run(taskId, sim.user_id, step.checkpointName);
        }
      }

      broadcast({
        type: "sim.success",
        data: { simId: params.simId, reward: { mood: 30, exp: 50 } },
        timestamp: Date.now(),
      });

      return {
        content: [{ type: "text", text: `恭喜你！全部通过！🎉\n成功的步骤已经导入到你的日程中。\n虾虾为你感到骄傲！` }],
      };
    },
  });
}

function generateFallbackSteps(taskTitle: string, freeText?: string) {
  // Simple template-based step generation
  return [
    {
      index: 0,
      checkpointName: `放下手机`,
      doScenario: "你放下了手机，世界清静了。大脑开始从短视频模式切换到工作模式。",
      giveupScenario: "你又刷了半小时短视频，时间一分一秒流逝...",
    },
    {
      index: 1,
      checkpointName: `打开材料，看一眼就行`,
      doScenario: `你打开了「${taskTitle}」的材料，发现没那么可怕。第一步总是最难的，但你已经迈出了。`,
      giveupScenario: "材料就在那里，但你选择了关掉它。「明天再说吧」——这句话你说了多少次了？",
    },
    {
      index: 2,
      checkpointName: `专注5分钟`,
      doScenario: "5分钟过去了，你发现自己居然进入了状态。惯性开始帮你工作了。",
      giveupScenario: "连5分钟都不愿意尝试？你的小龙虾在角落默默流泪。",
    },
    {
      index: 3,
      checkpointName: `完成第一个小目标`,
      doScenario: `「${taskTitle}」的第一个部分搞定了！成就感涌上来，你开始相信今天能完成。`,
      giveupScenario: "差一点就能看到进展了，但你选择了放弃。这个任务会在深夜提醒你它的存在。",
    },
  ];
}
