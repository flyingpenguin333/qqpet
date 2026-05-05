# 开发任务清单与自动化

用于追踪功能实现进度，同时记录可自动化的部分。

---

## 功能级任务清单

### 一、生命系统 (Life System) 

- [ ] **Hook 实现**
  - [ ] `after_tool_call` hook 拦截工具执行
  - [ ] `before_prompt_build` hook 注入宠物状态到系统提示
  - [ ] 定时心情衰减 setInterval 逻辑

- [ ] **数据库**
  - [ ] pet_states 表创建和初始化
  - [ ] PetEngine 类实现（applyReward, getState, checkStageUp）
  - [ ] TOOL_REWARD_MAP 常量定义

- [ ] **WebSocket**
  - [ ] 宠物状态变化时推送 `pet.state_update` 消息
  - [ ] 宠物动作变化时推送 `pet.action` 消息

- [ ] **Electron UI**
  - [ ] Pet 组件（Lottie 动画）
  - [ ] PetBar 组件（心情条、经验条、阶段显示）
  - [ ] 连接 WebSocket 并响应宠物状态

- [ ] **测试**
  - [ ] 手动测试：完成任务 → 宠物心情 +15, exp +20
  - [ ] 手动测试：4 小时不操作 → 心情 -5
  - [ ] 手动测试：经验达到阈值 → 自动升级

---

### 二、日程日历 (Calendar)

- [ ] **Tool 实现**
  - [ ] `task_add` tool 创建任务
  - [ ] `task_complete` tool 标记完成（触发奖励）
  - [ ] `task_list` tool 查询任务

- [ ] **自然语言解析**
  - [ ] 创建 `task-parsing.md` Skill（或在 LLM 提示中定义）
  - [ ] 测试 "明天交高数作业" → 自动设置 deadline

- [ ] **主动提醒**
  - [ ] 实现定时检查函数（24h / 4h / 1h 三阶段）
  - [ ] 集成 QQ 主动消息 API
  - [ ] 集成 WebSocket 推送到 Electron

- [ ] **REST API**
  - [ ] GET /api/tasks/:userId
  - [ ] POST /api/tasks/:userId
  - [ ] PATCH /api/tasks/:userId/:taskId

- [ ] **Electron UI**
  - [ ] Calendar 组件（日期网格 + 任务列表）
  - [ ] TaskList 组件（竖向任务列表，支持标记完成）
  - [ ] 自动刷新（WebSocket 推送）

- [ ] **测试**
  - [ ] 在 QQ 发送任务 → Electron 日历显示
  - [ ] 点击任务完成 → 宠物庆祝
  - [ ] 手动创建任务 → 定时器触发提醒

---

### 三、专注计时 (Focus Timer)

- [ ] **Tool 实现**
  - [ ] `focus_start` tool（参数：duration_min）
  - [ ] `focus_stop` tool（中途停止）
  - [ ] `focus_status` tool（查询进度）

- [ ] **FocusEngine 实现**
  - [ ] 倒计时逻辑（setTimeout）
  - [ ] 进度推送（1 秒/次）
  - [ ] 完成时触发奖励（+10心情+30经验）
  - [ ] 中途退出的比例奖励逻辑

- [ ] **WebSocket**
  - [ ] `focus.progress` 消息（每秒推送剩余时间）
  - [ ] `focus.completed` 消息（含奖励数据）

- [ ] **QQ 主动消息**
  - [ ] 专注完成时发送 "专注结束啦！" 消息

- [ ] **Electron UI**
  - [ ] FocusTimer 组件（圆形进度环 + 倒计时）
  - [ ] 宠物切换 "focusing" 动作
  - [ ] 完成时显示庆祝动画和奖励反馈

- [ ] **测试**
  - [ ] QQ 发送 "开始专注25分钟" → 计时开始
  - [ ] 25 分钟后自动完成 → 奖励
  - [ ] 中途停止 → 减少奖励

---

### 四、拖延症推演 (Procrastination Simulation)

- [ ] **Skill 创建**
  - [ ] 编写 `procrastination.md` Skill（LLM 生成计划的 Prompt）

- [ ] **Tool 实现**
  - [ ] `sim_start` tool（接收任务+自由输入，生成步骤）
  - [ ] `sim_step_choose` tool（接收选择，推进下一步）
  - [ ] `sim_get_state` tool（查询当前推演状态）

- [ ] **SimEngine 实现**
  - [ ] LLM 调用生成推演步骤（集成 Skill）
  - [ ] 预设模板兜底（LLM 失败时自动降级）
  - [ ] 状态机管理（current_step, user_choice, final_outcome）
  - [ ] 成功步骤导入为任务（调用 task_add）
  - [ ] 奖励计算（全继续 +25心情+50经验，混合 +5心情+10经验，全放弃 -10心情）

- [ ] **WebSocket**
  - [ ] `sim.started` 消息（含步骤列表）
  - [ ] `sim.step` 消息（当前关卡的情景文字）
  - [ ] `sim.success` / `sim.failed` 消息

- [ ] **Electron UI**
  - [ ] Simulation 组件（弹窗式推演界面）
  - [ ] 关卡列表竖向显示（已通过/当前/未开始）
  - [ ] 情景卡片显示（两个 card：继续情景 vs 放弃情景）
  - [ ] 两个大按钮：「继续」「放弃」
  - [ ] 结局屏幕（成功祝贺 + 宠物庆祝）

- [ ] **QQ 触发方式**
  - [ ] 用户说 "帮我推演拖延" → 打开弹窗

- [ ] **测试**
  - [ ] 端到端：输入任务 → 生成计划 → 逐关推进 → 导入日历
  - [ ] 测试预设模板兜底
  - [ ] 测试中途放弃

---

### 五、QQ 对话接入 (QQ Integration)

- [ ] **OpenClaw 配置**
  - [ ] 安装 `openclaw-qqbot` 插件
  - [ ] 配置 openclaw.json（QQ_APP_ID, QQ_TOKEN, SECRET）
  - [ ] 验证 QQ Bot 能接收消息

- [ ] **SOUL.md 编写**
  - [ ] 定义小龙虾的人格和能力
  - [ ] 列出可调用的所有 Tool
  - [ ] 定义回复风格和上下文

- [ ] **主动消息 API**
  - [ ] 封装 `qq-notifier.ts`（调用 QQ 官方 API）
  - [ ] 处理频率限制（每天 45 条）
  - [ ] 实现重试机制

- [ ] **消息路由**
  - [ ] QQ 消息 → LLM 理解 → 调用对应 Tool
  - [ ] 验证所有命令都能被理解和执行

- [ ] **测试**
  - [ ] 完整流程：QQ 发任务 → DB 存储 → Electron 显示 → 完成后宠物庆祝 → QQ 收到通知

---

### 六、Electron 桌面端

- [ ] **窗口配置**
  - [ ] 创建透明无边框窗口
  - [ ] 配置始终置顶
  - [ ] 支持拖动

- [ ] **WebSocket 连接**
  - [ ] useWebSocket Hook 实现
  - [ ] 自动重连逻辑
  - [ ] 消息处理分发

- [ ] **状态管理**
  - [ ] 全局 PetState
  - [ ] 任务列表
  - [ ] 当前焦点会话（专注/推演）

- [ ] **主要组件**
  - [ ] Pet（Lottie 动画）
  - [ ] PetBar（心情+经验+阶段）
  - [ ] Calendar（日历+任务）
  - [ ] TaskList（任务列表）
  - [ ] FocusTimer（圆形进度环）
  - [ ] Simulation（推演弹窗）

- [ ] **主界面布局**
  - [ ] 宠物居中（60%）+ 任务列表（40%）
  - [ ] 右键菜单
  - [ ] 系统托盘图标

- [ ] **测试**
  - [ ] 启动时能正确连接后端
  - [ ] 接收 WebSocket 消息并更新 UI
  - [ ] 所有组件正确显示和交互

---

## 可自动化部分

### 代码生成脚本

#### 1. TypeScript 类型定义自动生成

```bash
# 脚本位置：scripts/gen-types.ts
# 功能：根据数据库 schema 生成 TypeScript types
# 触发：npm run gen:types

使用：
- 定义 SQL Schema
- 运行脚本 → 自动生成 types.ts
- 避免手写 type 和 SQL 字段不一致
```

#### 2. OpenClaw Plugin 骨架生成

```bash
# 脚本：scripts/gen-plugin.ts <plugin-name>
# 功能：生成标准插件目录结构
# 运行：npm run gen:plugin pet-life

生成：
- server/plugins/pet-life/
  - index.ts (register 入口)
  - hooks/
    - after-tool-call.ts
    - before-prompt-build.ts
  - tools/
    - (工具定义)
  - types.ts
  - constants.ts
```

#### 3. Hook 拦截器样板生成

```typescript
// 脚本：scripts/gen-hook-template.ts <hook-name> <handler-name>
// 生成标准的 Hook 注册代码

示例：
npm run gen:hook after_tool_call reward-trigger
→ 生成

api.registerHook("after_tool_call", async (event) => {
  // TODO: implement reward trigger
  console.log("Hook: after_tool_call", event);
}, { name: "plugin.reward-trigger" });
```

### 工作流自动化

#### 1. 功能开发流程自动化

```bash
# 脚本：scripts/start-feature.sh <feature-name>
# 功能：为新功能自动创建目录、文件、工作分支

运行：npm run start-feature task-manager
自动：
1. 创建 feature/task-manager 分支
2. 创建目录结构
3. 生成 TODO 检查清单（本文件对应部分）
4. 生成初始 types / constants
```

#### 2. 数据库迁移脚本生成

```bash
# 脚本：scripts/gen-migration.ts
# 场景：添加新的 DB 表或字段时

运行：npm run gen:migration add_task_priority
生成：migrations/TIMESTAMP_add_task_priority.ts
内容：
- UP: CREATE TABLE
- DOWN: DROP TABLE
```

#### 3. API 文档自动生成

```bash
# 脚本：scripts/gen-api-docs.ts
# 从 Express 路由定义自动生成 API 文档

npm run gen:api-docs
→ docs/API.md （OpenAPI 3.0 格式）
```

#### 4. 单元测试骨架生成

```bash
# 脚本：scripts/gen-test.ts <file-path>
# 为新文件自动生成测试骨架

npm run gen:test server/services/pet-engine.ts
→ 生成 server/services/__tests__/pet-engine.test.ts
内容：describe + it 骨架，覆盖所有导出函数
```

### CI/CD 自动化检查

#### 1. 类型检查 + Linting

```yaml
# .github/workflows/type-check.yml
on: [pull_request]
jobs:
  check:
    - tsc --noEmit
    - eslint . --ext .ts,.tsx
```

#### 2. 数据库一致性检查

```bash
# 脚本：scripts/check-db-sync.ts
# 功能：检查 TypeScript types 与 SQL schema 是否一致

npm run check:db-sync
→ 报告不一致的字段、类型、约束
```

#### 3. Hook / Tool 注册检查

```bash
# 脚本：scripts/check-hooks.ts
# 功能：列出所有已注册的 Hook 和 Tool

npm run check:hooks
→ 输出：
  - 所有已注册 Hook 及对应 plugin
  - 所有已注册 Tool 及文档
  - 未被 Hook 处理的工具列表（提醒检查遗漏）
```

---

## 重复工作最小化方案

### 方案 1：代码生成模板库

```
templates/
  ├── hook-template.ts.ejs
  ├── tool-template.ts.ejs
  ├── plugin-index.ts.ejs
  ├── react-component.tsx.ejs
  └── service-class.ts.ejs

脚本使用这些模板，填充具体参数生成代码
```

### 方案 2：配置驱动开发

```typescript
// config/features.json
{
  "features": {
    "pet-life": {
      "hooks": ["after_tool_call", "before_prompt_build"],
      "tools": [],
      "skills": [],
      "db_tables": ["pet_states"],
      "ws_messages": ["pet.state_update", "pet.action"],
      "electron_components": ["Pet", "PetBar"]
    },
    "calendar": {
      "hooks": [],
      "tools": ["task_add", "task_complete", "task_list"],
      "skills": ["task-parsing"],
      "db_tables": ["tasks"],
      ...
    }
  }
}

// 脚本读取这个配置，自动生成：
// - 数据库初始化（所有 DB tables）
// - WebSocket 消息类型定义
// - React 组件 TODO 清单
// - 实现检查清单（自动更新本文件）
```

### 方案 3：集成测试自动化

```bash
# scripts/test-feature.sh <feature>
# 为整个功能跑集成测试

npm run test:feature pet-life
→ 运行：
  1. 数据库重置
  2. Hook 工作流测试
  3. WebSocket 消息验证
  4. 端到端测试（QQ → DB → Electron）
  5. 性能基准测试
```

---

## 建议的开发流程

1. **定义功能配置**
   ```bash
   npm run start-feature calendar
   # 自动生成文件结构和清单
   ```

2. **生成代码骨架**
   ```bash
   npm run gen:plugin calendar
   npm run gen:hook message:received task-routing
   npm run gen:tool task_add
   ```

3. **填充实现**
   - 根据 docs/FEATURE_IMPLEMENTATION_MAP.md 实现逻辑
   - 参考 docs/OPENCLAW_REFERENCE.md 调用 API

4. **类型检查**
   ```bash
   npm run check:db-sync
   npm run check:hooks
   npm run type-check
   ```

5. **测试**
   ```bash
   npm run test:feature calendar
   npm run test      # 全量单元测试
   ```

6. **文档更新**
   ```bash
   npm run gen:api-docs
   npm run gen:tests   # 更新测试覆盖率
   ```

---

*此文档定期更新，记录新的可自动化部分。*
