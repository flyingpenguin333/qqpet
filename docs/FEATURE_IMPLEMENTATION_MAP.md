# 功能实现映射表

本文档列出所有功能及其对应的 OpenClaw 实现机制。这是一份快速参考表，避免重复设计相同功能。

---

## 一、生命系统 (Life System)

### 需求
- 宠物心情/经验随 Agent 行为实时变化
- 完成任务 +15心情+20经验
- 专注完成 +10心情+30经验
- 长期不活动心情衰减

### 实现机制

| 组件 | 实现方式 | 文件 | 详情 |
|------|---------|------|------|
| 状态变化触发 | `after_tool_call` hook | `server/plugins/pet-life/hook-after-tool.ts` | 工具执行后触发 reward 计算 |
| 工具→奖励映射 | 常量表 | `server/constants.ts` | `TOOL_REWARD_MAP` |
| Pet Engine | 数据库操作封装 | `server/services/pet-engine.ts` | mood/exp 计算、阶段判定 |
| 状态注入 LLM | `before_prompt_build` hook | `server/plugins/pet-life/hook-before-prompt.ts` | 让 LLM 感知宠物心情 |
| 心情自动衰减 | setInterval | `server/plugins/pet-life/decay-scheduler.ts` | 每小时 -5 mood |
| 宠物动作反馈 | WebSocket 推送 | `server/ws-server.ts` | 状态变化时推送 |
| Electron 渲染 | Lottie 动画 | `electron/renderer/components/Pet.tsx` | 显示宠物和动画 |

### 核心代码框架

```typescript
// server/plugins/pet-life/index.ts
export default function register(api: PluginAPI) {
  // Hook 1: 工具执行后
  api.registerHook("after_tool_call", async (event) => {
    const reward = TOOL_REWARD_MAP[event.context.toolName];
    if (reward) {
      const newState = await petEngine.applyReward(event.sessionKey, reward);
      broadcast({ type: "pet.state_update", data: newState });
    }
  });

  // Hook 2: 系统提示注入
  api.registerHook("before_prompt_build", async (event) => {
    const state = await petEngine.getState(event.sessionKey);
    return {
      appendSystemContext: `[宠物状态] 心情: ${state.mood}/100, 阶段: ${state.stage}`
    };
  });

  // 定时心情衰减
  setInterval(async () => {
    const inactive = await db.getUsersInactiveSince(4 * 3600 * 1000);
    for (const userId of inactive) {
      const newState = await petEngine.applyReward(userId, { mood: -5, exp: 0 });
      broadcast({ type: "pet.state_update", data: newState });
    }
  }, 60 * 60 * 1000);
}
```

---

## 二、日程日历 (Calendar/Task Management)

### 需求
- QQ 对话自然语言添加任务
- Electron 日历查看
- 主动 DDL 提醒
- 任务完成奖励

### 实现机制

| 组件 | 实现方式 | 文件 | 详情 |
|------|---------|------|------|
| 自然语言理解 | LLM (via Skill or inline) | `server/skills/task-parsing.md` | Agent 本身有 NLU 能力 |
| 任务 CRUD | 自定义 Tool | `server/plugins/task-manager/tool-task.ts` | tool_task_add, tool_task_list, tool_task_complete |
| 主动提醒 | 定时检查 + 主动消息 | `server/services/reminder.ts` | 24h/4h/1h 三阶段提醒 |
| 任务完成奖励 | `after_tool_call` hook | (生命系统 Hook 复用) | tool_task_complete 触发奖励 |
| REST API | Express 路由 | `server/routes/api-tasks.ts` | GET/POST /api/tasks/:userId |
| Electron 日历 | React 组件 | `electron/renderer/components/Calendar.tsx` | 日历网格 + 任务列表 |

### 核心代码框架

```typescript
// server/plugins/task-manager/index.ts
export default function register(api: PluginAPI) {
  api.registerTool({
    name: "task_add",
    description: "Add a new task with deadline",
    parameters: Type.Object({
      title: Type.String(),
      deadline: Type.Optional(Type.Integer()),
      description: Type.Optional(Type.String())
    }),
    async execute(_id, params) {
      const taskId = await taskEngine.addTask({
        title: params.title,
        deadline: params.deadline,
        description: params.description
      });
      return { content: [{ type: "text", text: `Task added: ${taskId}` }] };
    }
  });

  api.registerTool({
    name: "task_complete",
    description: "Mark a task as completed",
    parameters: Type.Object({
      taskId: Type.String()
    }),
    async execute(_id, params) {
      await taskEngine.completeTask(params.taskId);
      return { content: [{ type: "text", text: "Task completed!" }] };
    }
  });

  // 定时提醒
  setInterval(async () => {
    const urgentTasks = await db.getTasksDueSoon([24, 4, 1]); // 24h, 4h, 1h
    for (const task of urgentTasks) {
      // 发送 QQ 主动消息、WebSocket 通知等
    }
  }, 10 * 60 * 1000); // 每 10 分钟检查一次
}
```

---

## 三、专注计时 (Focus Timer)

### 需求
- QQ 发起专注计时
- Electron 圆形进度环显示
- 完成后奖励
- 中途退出按比例奖励

### 实现机制

| 组件 | 实现方式 | 文件 | 详情 |
|------|---------|------|------|
| 专注启动 | 自定义 Tool | `server/plugins/focus-timer/tool-focus.ts` | tool_focus_start, tool_focus_stop |
| 进度跟踪 | 内存 Map + 定时器 | `server/services/focus-engine.ts` | 倒计时逻辑 |
| 完成触发 | setTimeout callback | `server/services/focus-engine.ts` | 计时结束调用 reward 和通知 |
| WebSocket 推送 | 定时更新进度 | `server/ws-server.ts` | focus.progress 消息 |
| 宠物动作 | `before_prompt_build` hook (可选) | 生命系统 | focusing 状态可注入 LLM |
| Electron UI | React 组件 | `electron/renderer/components/FocusTimer.tsx` | 圆形进度环 + 倒计时 |

### 核心代码框架

```typescript
// server/services/focus-engine.ts
export class FocusEngine {
  private timers = new Map<string, NodeJS.Timeout>();
  private sessions = new Map<string, FocusSession>();

  async startFocus(userId: string, durationMin: number) {
    const sessionId = uuid();
    const session: FocusSession = {
      id: sessionId,
      userId,
      durationMin,
      startedAt: Date.now(),
      endedAt: null,
      elapsed: 0
    };
    this.sessions.set(sessionId, session);

    // 进度推送
    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - session.startedAt;
      session.elapsed = elapsed;
      broadcast({ type: "focus.progress", data: { elapsed, durationMs: durationMin * 60 * 1000 } });
    }, 1000);

    // 完成触发
    const timer = setTimeout(() => {
      clearInterval(progressInterval);
      this.completeFocus(userId, sessionId);
    }, durationMin * 60 * 1000);

    this.timers.set(sessionId, timer);
    return sessionId;
  }

  private async completeFocus(userId: string, sessionId: string) {
    // 给奖励
    const reward = { mood: +10, exp: +30 };
    await petEngine.applyReward(userId, reward);
    
    // 推送结果
    broadcast({ type: "focus.completed", data: { reward } });
  }
}

// server/plugins/focus-timer/index.ts
export default function register(api: PluginAPI) {
  api.registerTool({
    name: "focus_start",
    description: "Start a focus session",
    parameters: Type.Object({
      durationMin: Type.Integer({ minimum: 1, maximum: 480 })
    }),
    async execute(_id, params) {
      const sessionId = await focusEngine.startFocus(_id, params.durationMin);
      return { content: [{ type: "text", text: `Focus started: ${params.durationMin} min` }] };
    }
  });
}
```

---

## 四、拖延症推演 (Procrastination Simulation)

### 需求
- Electron 弹窗输入任务/自由文本
- Agent 生成最小启动计划（3-5 步）
- 竖向关卡列表，用户选择继续/放弃
- 每步显示情景文字，最后显示结局
- 推演成功步骤导入日历

### 实现机制

| 组件 | 实现方式 | 文件 | 详情 |
|------|---------|------|------|
| Skill：推演生成 | Markdown + 系统 Prompt | `server/skills/procrastination.md` | Agent 生成推演计划 |
| 推演工具 | 自定义 Tool | `server/plugins/procrastination/tool-sim.ts` | tool_sim_start, tool_sim_step_choose, tool_sim_get_state |
| 状态机管理 | Plugin 内逻辑 | `server/plugins/procrastination/sim-engine.ts` | 关卡状态、用户选择流转 |
| 预设模板 | JSON 数据 | `server/data/sim-templates.json` | LLM 生成失败时的备用方案 |
| 结果导入 | tool_task_add 调用 | `server/plugins/procrastination/sim-engine.ts` | 成功步骤 → 新任务 |
| Electron UI | React 组件 | `electron/renderer/components/Simulation.tsx` | 弹窗、关卡列表、情景显示 |
| WebSocket 推送 | 新消息类型 | `server/ws-server.ts` | sim.step, sim.outcome |

### 核心代码框架

```typescript
// server/skills/procrastination.md
---
name: procrastination
description: Generate a procrastination-fighting plan
---

## Procrastination Simulation

User's task: {{taskTitle}}
Deadline: {{deadline}}
Current time: {{currentTime}}
User's note: {{freeText}}

Generate a 3-5 step minimal action plan. For each step:
1. Step name (very concrete action like "turn off computer")
2. Do scenario (vivid, positive future if user continues)
3. Giveup scenario (exaggerated, negative future if user gives up)

Return JSON array...

// server/plugins/procrastination/index.ts
export default function register(api: PluginAPI) {
  api.registerTool({
    name: "sim_start",
    description: "Start a procrastination simulation",
    parameters: Type.Object({
      taskTitle: Type.String(),
      deadline: Type.Optional(Type.Integer()),
      freeText: Type.Optional(Type.String())
    }),
    async execute(_id, params) {
      const simId = uuid();
      // 调用 Agent 的 procrastination skill
      // 这里关键：如何让 Agent 执行一个 Skill？
      // 方案 1: 在 before_prompt_build 中注入 "please run procrastination skill for xyz"
      // 方案 2: 直接调用 LLM API 生成 (不走 Agent loop)
      
      // 推荐方案 2: 在 Tool 中直接调用 LLM，避免嵌套
      const llmPrompt = buildSimPrompt(params);
      const steps = await llm.generate(llmPrompt, { fallback: TEMPLATES[taskCategory] });
      
      const sim = { id: simId, ...params, steps, currentStep: 0 };
      simulations.set(simId, sim);
      
      return { content: [{ type: "text", text: `Simulation started: ${simId}` }] };
    }
  });

  api.registerTool({
    name: "sim_step_choose",
    description: "Choose continue or giveup for current step",
    parameters: Type.Object({
      simId: Type.String(),
      choice: Type.Enum(["continue", "giveup"])
    }),
    async execute(_id, params) {
      const sim = simulations.get(params.simId);
      const step = sim.steps[sim.currentStep];
      step.userChoice = params.choice;

      if (params.choice === "giveup") {
        sim.status = "failed";
        // 心情 -10
        broadcast({ type: "sim.failed", data: { simId: params.simId } });
        return;
      }

      if (sim.currentStep < sim.steps.length - 1) {
        sim.currentStep++;
        broadcast({ type: "sim.step", data: { simId: params.simId, step: sim.steps[sim.currentStep] } });
      } else {
        sim.status = "success";
        // 导入任务、给奖励
        const successSteps = sim.steps.filter(s => s.userChoice === "continue");
        for (const step of successSteps) {
          await taskEngine.addTask({ title: step.checkpoint_name, source: "simulation" });
        }
        broadcast({ type: "sim.success", data: { simId: params.simId, reward: { mood: +25, exp: +50 } } });
      }
    }
  });
}
```

---

## 五、QQ 对话接入 (QQ Channel)

### 需求
- QQ Bot 接收消息
- 所有功能都通过 QQ 聊天发起
- 主动消息（提醒、完成通知）

### 实现机制

| 组件 | 实现方式 | 文件 | 详情 |
|------|---------|------|------|
| QQ Channel | OpenClaw 插件 | npm 包 `openclaw-qqbot` | 官方或社区实现 |
| 配置 | openclaw.json | `openclaw.json` | channels.type = "qq" |
| 消息路由 | LLM (Agent 本身) | SOUL.md | Agent 理解意图并调用 Tool |
| 主动消息 | 自定义 API | `server/services/qq-notifier.ts` | 调用 QQ API 发送消息 |

### 核心步骤

1. **安装 QQ Channel 插件**
   ```bash
   npm install openclaw-qqbot
   # 或
   openclaw plugins install openclaw-qqbot
   ```

2. **openclaw.json 配置**
   ```json
   {
     "channels": [
       {
         "type": "qq",
         "id": "qq-primary",
         "config": {
           "appId": "YOUR_APP_ID",
           "token": "YOUR_BOT_TOKEN",
           "secret": "YOUR_BOT_SECRET"
         }
       }
     ]
   }
   ```

3. **SOUL.md 定义 Agent 能力**
   ```markdown
   ## 你是一个住在桌面的小龙虾宠物
   
   你可以理解用户的意图并调用以下工具：
   - task_add: 用户说要加任务时
   - task_complete: 用户说完成了任务时
   - focus_start: 用户说要专注时
   - sim_start: 用户说要推演拖延时
   ```

4. **QQ 消息流**
   ```
   用户在 QQ 发消息
   → QQ Channel 接收 message:received
   → Agent LLM 推理（参考 SOUL.md）
   → Agent 调用对应 Tool (task_add 等)
   → Tool 执行业务逻辑
   → Hook 更新宠物状态、推送 WebSocket
   → Electron 动画更新
   ```

---

## 六、Electron 桌面端 (Desktop Pet)

### 需求
- 显示宠物动画（Lottie）
- 实时显示心情/经验条
- 日历、专注计时器、推演弹窗
- WebSocket 连接后端

### 实现机制

| 组件 | 实现方式 | 文件 | 详情 |
|------|---------|------|------|
| 主进程 | Electron | `electron/main.ts` | 创建窗口、菜单、托盘 |
| 渲染进程 | React + Vite | `electron/renderer/App.tsx` | UI 框架 |
| WebSocket 客户端 | ws 库 | `electron/renderer/hooks/useWebSocket.ts` | 连接后端、接收推送 |
| 宠物动画 | Lottie React | `electron/renderer/components/Pet.tsx` | Lottie 文件渲染 |
| 状态管理 | React Context | `electron/renderer/hooks/usePet.ts` | 全局宠物状态 |
| 日历组件 | 自建或 UI 库 | `electron/renderer/components/Calendar.tsx` | 日期 + 任务展示 |
| 专注计时 | 圆形进度环 | `electron/renderer/components/FocusTimer.tsx` | SVG 绘制 |
| 推演弹窗 | 模态框 | `electron/renderer/components/Simulation.tsx` | 关卡列表、情景卡片 |

### 核心架构

```typescript
// electron/renderer/App.tsx
export function App() {
  const { petState, taskList, focusSession, simulation } = usePet();
  
  return (
    <div className="dashboard">
      <Pet state={petState} />
      <PetBar mood={petState.mood} exp={petState.exp} stage={petState.stage} />
      {focusSession && <FocusTimer session={focusSession} />}
      {simulation && <Simulation sim={simulation} />}
      <Calendar tasks={taskList} />
    </div>
  );
}

// electron/renderer/hooks/usePet.ts
export function usePet() {
  const [petState, setPetState] = useState<PetState>(INITIAL_STATE);
  
  useEffect(() => {
    const ws = new WebSocket("ws://localhost:3001/ws?userId=xxx");
    ws.onmessage = (msg) => {
      const { type, data } = JSON.parse(msg.data);
      if (type === "pet.state_update") setPetState(data);
      // ... 其他消息类型处理
    };
  }, []);
  
  return { petState, ... };
}
```

---

## 总结映射表

| 功能 | Hook | Tool | Skill | 其他 |
|------|------|------|--------|------|
| 生命系统 | `after_tool_call`, `before_prompt_build` | — | — | setInterval 心情衰减 |
| 日程日历 | — | `task_add`, `task_complete` | `task-parsing` | REST API, 定时提醒 |
| 专注计时 | — | `focus_start`, `focus_stop` | — | setTimeout, progress WebSocket |
| 拖延推演 | — | `sim_start`, `sim_step_choose` | `procrastination` | LLM 生成, 预设模板, 导入任务 |
| QQ 接入 | `message:received` (自动) | — | SOUL.md | OpenClaw QQ Channel 插件 |
| Electron | — | — | — | WebSocket, React, Lottie |

---

*此表用于快速查询和避免重复设计，随时更新。*
