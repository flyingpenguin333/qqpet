# 生命系统 (Life System) - 完整技术设计

## 概述

生命系统是小龙虾 Agent 的核心，宠物的所有状态变化都来自用户的真实行为。实现方式：通过 OpenClaw 的 Hook 机制，在 Agent 每次执行工具后拦截并触发宠物状态更新。

---

## 一、整体架构

```
┌─────────────────────────────────────────────────────────────────┐
│                        OpenClaw Agent Loop                        │
│                                                                  │
│  User Message → LLM → Tool Call (task_complete, focus_start...) │
│                                └─────────┬──────────────┐       │
│                                          │              │       │
│                            before_tool_call hook   after_tool_call hook
│                                          │              │       │
│                                          v              v       │
│                        ┌────────────────────────────────────┐   │
│                        │   Pet Life Plugin (钩子拦截)      │   │
│                        │                                    │   │
│                        │  1. 识别工具类型                  │   │
│                        │  2. 查找 TOOL_REWARD_MAP          │   │
│                        │  3. 调用 PetEngine.applyReward()  │   │
│                        │  4. 推送 WebSocket 到 Electron   │   │
│                        └────────────────────────────────────┘   │
│                                          │                       │
│                                          v                       │
│                        ┌────────────────────────────────────┐   │
│                        │  SQLite Database (pet_states)     │   │
│                        │  mood: 50 → 65 (+15)             │   │
│                        │  exp: 100 → 120 (+20)            │   │
│                        │  stage: larva (unchanged)         │   │
│                        │  updated_at: now()               │   │
│                        └────────────────────────────────────┘   │
│                                          │                       │
└──────────────────────────────────────────┼───────────────────────┘
                                           │
                                   WebSocket Broadcast
                                           │
            ┌──────────────────────────────┼──────────────────────┐
            │                              │                      │
            v                              v                      v
    ┌──────────────┐           ┌──────────────────┐      ┌─────────────┐
    │ before_prompt│           │  Electron Render │      │ QQ Bot      │
    │ build hook   │           │   ┌──────────────┐│      │ (主动消息)   │
    │ (注入 LLM)    │           │   │ Pet 动画      ││      │             │
    └──────────────┘           │   │ PetBar 显示   ││      │ 心情里程碑   │
                               │   │ 实时更新      ││      │ 通知        │
                               │   └──────────────┘│      │             │
                               └──────────────────┘      └─────────────┘
```

---

## 二、核心数据模型

### 宠物状态表 (pet_states)

```sql
CREATE TABLE pet_states (
  user_id         TEXT PRIMARY KEY REFERENCES users(id),
  name            TEXT DEFAULT '小龙虾',
  mood            INTEGER DEFAULT 50,       -- 0-100，心情值
  exp             INTEGER DEFAULT 0,        -- 累计经验值
  stage           TEXT DEFAULT 'egg',       -- egg | larva | teen | adult
  current_action  TEXT DEFAULT 'idle',      -- 当前动作：idle/working/celebrating/sad/focusing/sleeping
  updated_at      INTEGER,                  -- 最后更新时间戳
  created_at      INTEGER                   -- 创建时间戳
);

-- 索引：加快查询
CREATE INDEX idx_pet_updated_at ON pet_states(updated_at);
CREATE INDEX idx_pet_stage ON pet_states(stage);
```

### 成长阶段映射

```typescript
// server/constants.ts
export const PET_STAGES = {
  EGG: { name: 'egg', expRange: [0, 99], description: '虾蛋' },
  LARVA: { name: 'larva', expRange: [100, 299], description: '幼体' },
  TEEN: { name: 'teen', expRange: [300, 599], description: '少年' },
  ADULT: { name: 'adult', expRange: [600, Infinity], description: '成体' }
};

export const STAGE_ORDER = ['egg', 'larva', 'teen', 'adult'];

// 工具执行 → 心情/经验映射
export const TOOL_REWARD_MAP: Record<string, { mood: number; exp: number }> = {
  // 任务完成：大奖励
  task_complete: { mood: +15, exp: +20 },
  
  // 任务添加：小奖励（鼓励用户建立习惯）
  task_add: { mood: +3, exp: 0 },
  
  // 专注完成：中等奖励
  focus_complete: { mood: +10, exp: +30 },
  
  // 推演选择：微小奖励
  sim_step_continue: { mood: +5, exp: +10 },
  
  // 推演成功：大奖励
  sim_complete_success: { mood: +25, exp: +50 },
  
  // 推演放弃：惩罚
  sim_step_giveup: { mood: -10, exp: 0 },
  
  // 任务逾期：惩罚
  task_overdue: { mood: -10, exp: 0 }
};
```

### 心情与行为映射

```typescript
export const MOOD_STATE_MAP = {
  [80, 100]: { action: 'celebrating', description: '开心' },
  [60, 79]: { action: 'idle', description: '正常' },
  [40, 59]: { action: 'idle', description: '一般' },
  [20, 39]: { action: 'sad', description: '低落' },
  [0, 19]: { action: 'sad', description: '萎靡' }
};
```

---

## 三、Plugin 实现（Pet Life Plugin）

### 文件结构

```
server/plugins/pet-life/
├── index.ts              # Plugin 主入口，register() 函数
├── hooks/
│   ├── after-tool-call.ts       # Hook：工具执行后 → 奖励计算
│   └── before-prompt-build.ts   # Hook：系统提示注入 → LLM 感知宠物状态
├── services/
│   ├── pet-engine.ts            # PetEngine 类（状态计算引擎）
│   └── mood-decay.ts            # 心情自动衰减定时任务
└── types.ts                      # TypeScript 类型定义
```

### 1. Plugin 主入口 (index.ts)

```typescript
// server/plugins/pet-life/index.ts
import type { PluginAPI } from "openclaw/plugin-sdk";
import { petEngine } from "../../services/pet-engine";
import { setupAfterToolCallHook } from "./hooks/after-tool-call";
import { setupBeforePromptBuildHook } from "./hooks/before-prompt-build";
import { setupMoodDecayScheduler } from "./services/mood-decay";

export default function register(api: PluginAPI) {
  // 注册 Hook：工具执行后
  setupAfterToolCallHook(api, petEngine);
  
  // 注册 Hook：系统提示注入
  setupBeforePromptBuildHook(api, petEngine);
  
  // 启动定时任务：心情自动衰减
  setupMoodDecayScheduler(petEngine);
}
```

### 2. Hook：工具执行后 (after-tool-call.ts)

```typescript
// server/plugins/pet-life/hooks/after-tool-call.ts
import type { PluginAPI } from "openclaw/plugin-sdk";
import { PetEngine } from "../services/pet-engine";
import { TOOL_REWARD_MAP } from "../../../constants";
import { broadcast } from "../../../ws-server";

export function setupAfterToolCallHook(api: PluginAPI, petEngine: PetEngine) {
  api.registerHook(
    "after_tool_call",
    async (event) => {
      try {
        const toolName = event.context?.toolName as string;
        const sessionKey = event.sessionKey;
        
        // 获取该工具对应的奖励
        const reward = TOOL_REWARD_MAP[toolName];
        if (!reward) {
          // 工具没有奖励映射，不处理
          return;
        }
        
        // 应用奖励（更新 mood/exp/stage）
        const newState = await petEngine.applyReward(sessionKey, reward);
        
        // 通过 WebSocket 推送宠物状态更新
        broadcast({
          type: "pet.state_update",
          data: {
            mood: newState.mood,
            exp: newState.exp,
            stage: newState.stage,
            currentAction: newState.currentAction,
            updatedAt: newState.updatedAt
          }
        });
        
        // 如果发生了阶段升级，额外推送升级事件和宠物动作
        if (event.context?.stageUpgrade) {
          broadcast({
            type: "pet.action",
            data: { action: "evolution" }
          });
        }
        
      } catch (error) {
        console.error("Error in after_tool_call hook:", error);
        // Hook 不应该抛异常，静默失败
      }
    },
    { name: "pet-life.after-tool-call", description: "Apply reward after tool execution" }
  );
}
```

### 3. Hook：系统提示注入 (before-prompt-build.ts)

```typescript
// server/plugins/pet-life/hooks/before-prompt-build.ts
import type { PluginAPI } from "openclaw/plugin-sdk";
import { PetEngine } from "../services/pet-engine";

export function setupBeforePromptBuildHook(api: PluginAPI, petEngine: PetEngine) {
  api.registerHook(
    "before_prompt_build",
    async (event) => {
      try {
        const sessionKey = event.sessionKey;
        const petState = await petEngine.getState(sessionKey);
        
        // 根据宠物心情，生成系统提示的补充文本
        const moodDescription = getMoodDescription(petState.mood);
        const stageDescription = getStageDescription(petState.stage);
        
        return {
          appendSystemContext: `
[宠物状态] 
- 名字: ${petState.name}
- 心情: ${petState.mood}/100 (${moodDescription})
- 经验: ${petState.exp}
- 阶段: ${stageDescription}

根据宠物的心情状态调整你的回复语气：
- 心情开心(80+): 用更多笑脸和鼓励词汇
- 心情低落(低于40): 用更温暖和安慰的语气，提供鼓励
`
        };
      } catch (error) {
        console.error("Error in before_prompt_build hook:", error);
        return {}; // 返回空对象，不影响 LLM 调用
      }
    },
    { name: "pet-life.before-prompt-build", description: "Inject pet state into system prompt" }
  );
}

function getMoodDescription(mood: number): string {
  if (mood >= 80) return '😄 开心';
  if (mood >= 60) return '😊 正常';
  if (mood >= 40) return '😐 一般';
  if (mood >= 20) return '😔 低落';
  return '😢 萎靡';
}

function getStageDescription(stage: string): string {
  const stageMap: Record<string, string> = {
    egg: '🥚 虾蛋',
    larva: '🦐 幼体',
    teen: '🦑 少年',
    adult: '🦞 成体'
  };
  return stageMap[stage] || stage;
}
```

### 4. 宠物引擎 (pet-engine.ts)

```typescript
// server/services/pet-engine.ts
import Database from "better-sqlite3";
import { PetState } from "../types";
import { PET_STAGES, STAGE_ORDER } from "../constants";

export class PetEngine {
  constructor(private db: Database.Database) {}
  
  /**
   * 获取宠物当前状态
   */
  async getState(userId: string): Promise<PetState> {
    const stmt = this.db.prepare("SELECT * FROM pet_states WHERE user_id = ?");
    let state = stmt.get(userId) as PetState | undefined;
    
    if (!state) {
      // 首次查询，初始化宠物
      state = await this.initializePet(userId);
    }
    
    return state;
  }
  
  /**
   * 初始化用户的宠物（首次）
   */
  private async initializePet(userId: string): Promise<PetState> {
    const now = Date.now();
    const stmt = this.db.prepare(`
      INSERT INTO pet_states (user_id, name, mood, exp, stage, current_action, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(userId, '小龙虾', 50, 0, 'egg', 'idle', now, now);
    
    return this.getState(userId);
  }
  
  /**
   * 应用奖励（核心函数）
   * 
   * 流程：
   * 1. 获取当前状态
   * 2. 应用 mood/exp 变化
   * 3. 检查是否升级
   * 4. 更新 currentAction (celebrating / sad)
   * 5. 保存到 DB
   */
  async applyReward(userId: string, reward: { mood: number; exp: number }): Promise<PetState> {
    let state = await this.getState(userId);
    
    // 1. 应用心情和经验变化
    state.mood = Math.max(0, Math.min(100, state.mood + reward.mood));
    state.exp = Math.max(0, state.exp + reward.exp);
    
    // 2. 检查阶段升级
    const newStage = this.getStageByExp(state.exp);
    const stageUpgraded = newStage !== state.stage;
    if (stageUpgraded) {
      state.stage = newStage;
    }
    
    // 3. 更新 currentAction（暂时性，表示宠物的情感反应）
    if (reward.mood > 0) {
      state.currentAction = 'celebrating'; // 1 秒后恢复为 idle
      setTimeout(() => {
        this.resetActionToIdle(userId);
      }, 1000);
    } else if (reward.mood < 0) {
      state.currentAction = 'sad'; // 2 秒后恢复为 idle
      setTimeout(() => {
        this.resetActionToIdle(userId);
      }, 2000);
    }
    
    // 4. 更新数据库
    state.updatedAt = Date.now();
    const stmt = this.db.prepare(`
      UPDATE pet_states 
      SET mood = ?, exp = ?, stage = ?, current_action = ?, updated_at = ?
      WHERE user_id = ?
    `);
    stmt.run(state.mood, state.exp, state.stage, state.currentAction, state.updatedAt, userId);
    
    return state;
  }
  
  /**
   * 根据经验值确定阶段
   */
  private getStageByExp(exp: number): string {
    for (const stage of STAGE_ORDER) {
      const range = PET_STAGES[stage.toUpperCase()].expRange;
      if (exp >= range[0] && exp <= range[1]) {
        return stage;
      }
    }
    return 'adult'; // 经验最高，返回成体
  }
  
  /**
   * 设置宠物动作（用于外部调用，比如专注开始）
   */
  async setAction(userId: string, action: string): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE pet_states SET current_action = ?, updated_at = ? WHERE user_id = ?
    `);
    stmt.run(action, Date.now(), userId);
  }
  
  /**
   * 重置宠物为 idle 状态（内部调用）
   */
  private resetActionToIdle(userId: string): void {
    const stmt = this.db.prepare(`
      UPDATE pet_states SET current_action = 'idle', updated_at = ? WHERE user_id = ?
    `);
    stmt.run(Date.now(), userId);
  }
  
  /**
   * 获取不活跃用户（用于心情衰减）
   */
  async getInactiveUsers(inactiveSinceMs: number): Promise<string[]> {
    const threshold = Date.now() - inactiveSinceMs;
    const stmt = this.db.prepare(`
      SELECT user_id FROM pet_states WHERE updated_at < ?
    `);
    const rows = stmt.all(threshold) as Array<{ user_id: string }>;
    return rows.map(r => r.user_id);
  }
}
```

### 5. 心情自动衰减 (mood-decay.ts)

```typescript
// server/services/mood-decay.ts
import { PetEngine } from "./pet-engine";
import { broadcast } from "../ws-server";

const INACTIVITY_THRESHOLD = 4 * 60 * 60 * 1000; // 4 小时
const MOOD_DECAY_VALUE = -5;
const CHECK_INTERVAL = 60 * 60 * 1000; // 1 小时检查一次

export function setupMoodDecayScheduler(petEngine: PetEngine) {
  setInterval(async () => {
    try {
      const inactiveUsers = await petEngine.getInactiveUsers(INACTIVITY_THRESHOLD);
      
      for (const userId of inactiveUsers) {
        const newState = await petEngine.applyReward(userId, { mood: MOOD_DECAY_VALUE, exp: 0 });
        
        // 推送状态更新
        broadcast({
          type: "pet.state_update",
          data: {
            mood: newState.mood,
            exp: newState.exp,
            stage: newState.stage,
            updatedAt: newState.updatedAt
          }
        });
        
        console.log(`[PetLife] Mood decay for user ${userId}: ${newState.mood}`);
      }
    } catch (error) {
      console.error("Error in mood decay scheduler:", error);
    }
  }, CHECK_INTERVAL);
}
```

---

## 四、WebSocket 消息协议

生命系统通过以下消息类型与 Electron 通信：

```typescript
// server/ws-server.ts - 发送的消息格式

// 1. 宠物状态更新（核心消息，频繁发送）
{
  type: "pet.state_update",
  data: {
    mood: number,
    exp: number,
    stage: string,
    currentAction: string,
    updatedAt: number
  }
}

// 2. 宠物动作变化（触发特定动画）
{
  type: "pet.action",
  data: {
    action: "celebrating" | "sad" | "working" | "focusing" | "sleeping" | "idle" | "evolution"
  }
}

// 3. 阶段升级事件（里程碑）
{
  type: "pet.stage_up",
  data: {
    newStage: string,
    milestone: string // 如 "成长到少年阶段！"
  }
}
```

---

## 五、Electron 前端集成

### 宠物状态 Hook (usePet.ts)

```typescript
// electron/renderer/hooks/usePet.ts
import { useEffect, useState } from 'react';
import { useWebSocket } from './useWebSocket';

interface PetState {
  mood: number;
  exp: number;
  stage: string;
  currentAction: string;
  updatedAt: number;
}

export function usePet() {
  const [petState, setPetState] = useState<PetState>({
    mood: 50,
    exp: 0,
    stage: 'egg',
    currentAction: 'idle',
    updatedAt: Date.now()
  });
  
  const ws = useWebSocket();
  
  useEffect(() => {
    if (!ws) return;
    
    const handleMessage = (message: any) => {
      if (message.type === 'pet.state_update') {
        setPetState(message.data);
      } else if (message.type === 'pet.action') {
        // 更新 currentAction 但保持其他状态
        setPetState(prev => ({
          ...prev,
          currentAction: message.data.action,
          updatedAt: Date.now()
        }));
      } else if (message.type === 'pet.stage_up') {
        // 里程碑通知
        notifyStageUp(message.data.newStage);
      }
    };
    
    ws.addEventListener('message', (e) => {
      const message = JSON.parse(e.data);
      handleMessage(message);
    });
    
  }, [ws]);
  
  return petState;
}

function notifyStageUp(stage: string) {
  // 弹出通知、播放特殊音效等
}
```

### 宠物组件 (Pet.tsx)

```typescript
// electron/renderer/components/Pet.tsx
import React, { useState, useEffect } from 'react';
import Lottie from 'lottie-react';

interface PetProps {
  state: PetState;
}

export function Pet({ state }: PetProps) {
  const getLottieFile = (stage: string, action: string) => {
    // 根据成长阶段和动作选择不同的 Lottie 文件
    // 比如：larva-celebrating.json, adult-idle.json 等
    return `/animations/${stage}-${action}.json`;
  };
  
  return (
    <div className="pet-container">
      <Lottie
        animationData={getLottieFile(state.stage, state.currentAction)}
        loop={true}
        autoplay={true}
      />
      <div className="pet-name">{state.name || '小龙虾'}</div>
    </div>
  );
}
```

### 宠物信息条 (PetBar.tsx)

```typescript
// electron/renderer/components/PetBar.tsx
import React from 'react';

interface PetBarProps {
  mood: number;
  exp: number;
  stage: string;
}

export function PetBar({ mood, exp, stage }: PetBarProps) {
  const getMoodColor = (mood: number) => {
    if (mood >= 80) return '#FFD700'; // 金色 - 开心
    if (mood >= 60) return '#90EE90'; // 浅绿 - 正常
    if (mood >= 40) return '#FFB6C1'; // 浅粉 - 一般
    return '#FF6347'; // 番茄红 - 低落
  };
  
  const stageNames: Record<string, string> = {
    egg: '🥚 虾蛋',
    larva: '🦐 幼体',
    teen: '🦑 少年',
    adult: '🦞 成体'
  };
  
  // 计算当前阶段的经验进度
  const getExpProgress = (stage: string, exp: number) => {
    const thresholds = { egg: [0, 99], larva: [100, 299], teen: [300, 599], adult: [600, Infinity] };
    const [min, max] = thresholds[stage] || [0, 100];
    return ((exp - min) / (max - min + 1)) * 100;
  };
  
  return (
    <div className="pet-bar">
      <div className="stage-label">{stageNames[stage]}</div>
      
      <div className="mood-bar">
        <div className="label">心情</div>
        <div className="bar-bg">
          <div
            className="bar-fill"
            style={{ width: `${mood}%`, backgroundColor: getMoodColor(mood) }}
          />
        </div>
        <div className="value">{mood}/100</div>
      </div>
      
      <div className="exp-bar">
        <div className="label">经验</div>
        <div className="bar-bg">
          <div
            className="bar-fill"
            style={{ width: `${getExpProgress(stage, exp)}%` }}
          />
        </div>
        <div className="value">{exp}</div>
      </div>
    </div>
  );
}
```

---

## 六、测试计划

### 单元测试 (pet-engine.test.ts)

```typescript
// server/services/__tests__/pet-engine.test.ts
describe('PetEngine', () => {
  let db: Database.Database;
  let engine: PetEngine;
  
  beforeEach(() => {
    db = new Database(':memory:');
    // 初始化数据库 schema
    initializeDatabase(db);
    engine = new PetEngine(db);
  });
  
  it('should initialize a new pet with default state', async () => {
    const state = await engine.getState('user123');
    expect(state.mood).toBe(50);
    expect(state.exp).toBe(0);
    expect(state.stage).toBe('egg');
  });
  
  it('should apply reward and update mood/exp', async () => {
    const state = await engine.applyReward('user123', { mood: +15, exp: +20 });
    expect(state.mood).toBe(65);
    expect(state.exp).toBe(20);
  });
  
  it('should upgrade stage when exp reaches threshold', async () => {
    // 第一次升级：0 → 100（幼体）
    for (let i = 0; i < 5; i++) {
      await engine.applyReward('user123', { mood: 0, exp: 20 });
    }
    let state = await engine.getState('user123');
    expect(state.stage).toBe('larva');
    expect(state.exp).toBe(100);
  });
  
  it('should not exceed mood bounds (0-100)', async () => {
    let state = await engine.applyReward('user123', { mood: +100, exp: 0 });
    expect(state.mood).toBe(100);
    
    state = await engine.applyReward('user123', { mood: -200, exp: 0 });
    expect(state.mood).toBe(0);
  });
  
  it('should set action and reset after timeout', async () => {
    await engine.setAction('user123', 'celebrating');
    let state = await engine.getState('user123');
    expect(state.currentAction).toBe('celebrating');
    
    // 等待自动重置
    await new Promise(resolve => setTimeout(resolve, 1100));
    state = await engine.getState('user123');
    expect(state.currentAction).toBe('idle');
  });
});
```

### 集成测试 (life-system.integration.test.ts)

```typescript
// tests/integration/life-system.integration.test.ts
describe('Life System Integration', () => {
  // 模拟完整流程：task_complete 工具执行 → after_tool_call hook → 宠物状态更新 → WebSocket 推送
  
  it('should complete full workflow: task completion → reward → state update', async () => {
    // 1. 初始状态
    let petState = await db.getPetState('user123');
    expect(petState.mood).toBe(50);
    
    // 2. 模拟 task_complete 工具执行
    // (在实际测试中需要启动完整的 OpenClaw 实例)
    const reward = TOOL_REWARD_MAP['task_complete'];
    const newState = await petEngine.applyReward('user123', reward);
    
    // 3. 验证状态更新
    expect(newState.mood).toBe(65);
    expect(newState.exp).toBe(20);
    expect(newState.currentAction).toBe('celebrating');
    
    // 4. 验证 WebSocket 消息（如果有消息队列的话）
    // const wsMessage = await wsQueue.pop();
    // expect(wsMessage.type).toBe('pet.state_update');
  });
});
```

---

## 七、部署和配置

### 1. 数据库初始化

```typescript
// server/db.ts
export function initializeDatabase(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pet_states (
      user_id TEXT PRIMARY KEY,
      name TEXT DEFAULT '小龙虾',
      mood INTEGER DEFAULT 50,
      exp INTEGER DEFAULT 0,
      stage TEXT DEFAULT 'egg',
      current_action TEXT DEFAULT 'idle',
      updated_at INTEGER,
      created_at INTEGER
    );
    
    CREATE INDEX IF NOT EXISTS idx_pet_updated_at ON pet_states(updated_at);
  `);
}
```

### 2. Plugin 加载配置

```json
// openclaw.json
{
  "plugins": [
    {
      "id": "pet-life",
      "path": "./server/plugins/pet-life"
    }
  ]
}
```

---

## 八、关键决策和理由

| 决策 | 理由 |
|------|------|
| 使用 `after_tool_call` Hook | 无延迟、不侵入 LLM 逻辑、工具执行完成后立即生效 |
| 使用 `before_prompt_build` Hook | LLM 能感知宠物状态，调整回复语气，实现双向绑定 |
| 心情自动衰减用 setInterval | 简单可靠，不依赖外部定时服务，单进程足够 |
| WebSocket 推送架构 | Electron 能实时响应，用户体验流畅 |
| SQLite 本地存储 | 单用户演示，无需服务器，隐私安全 |

---

## 九、下一步

完成生命系统后，按以下顺序实现其他功能：

1. **日程日历** - 基于生命系统的任务管理工具
2. **专注计时** - 在生命系统的基础上添加 focus_start 工具
3. **拖延推演** - 复杂的状态机和 LLM 集成
4. **QQ 接入** - 使用已有的 OpenClaw QQ Channel 插件

*本文档作为生命系统开发的完整参考，开发过程中遇到问题可回顾此文档。*
