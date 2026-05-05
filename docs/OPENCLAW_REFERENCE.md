# OpenClaw 技术参考库

本文档是 OpenClaw 官方文档的本地化精简版，用于项目开发参考。最后更新：2026-05-04

**来源**: 
- https://docs.openclaw.ai/
- https://github.com/openclaw/openclaw

---

## 一、核心概念

### Agent Loop

```
消息到达 → before_prompt_build → LLM 推理 → before_model_resolve 
→ agent_end → 工具调用链 → before_tool_call / after_tool_call 
→ tool_result_persist → 消息发出
```

### Plugin vs Skill vs Hook

| 机制 | 本质 | 编写方式 | 加载时机 | 适用场景 |
|------|------|---------|---------|---------|
| **Skill** | API 集成描述 | Markdown | 启动时读取 | 调用外部 API、LLM 指令 |
| **Plugin** | 运行时模块 | TypeScript | 启动时加载 | 复杂业务逻辑、自定义工具 |
| **Hook** | 事件拦截器 | TypeScript | 运行时注册 | 自动化工作流、状态变化 |

---

## 二、完整 Hook 清单

### Agent Loop Hooks

| Hook 名 | 触发时机 | 接收参数 | 返回值 | 用途 |
|---------|---------|---------|--------|------|
| `before_model_resolve` | LLM 调用前（无消息时）| `{ agentId, sessionKey, channelId }` | `{ prependContext?, systemPrompt? }` | 修改系统提示、选择模型 |
| `before_prompt_build` | LLM 调用前（有消息时）| `{ agentId, sessionKey, channelId, messages[] }` | `{ prependContext?, systemPrompt?, appendSystemContext? }` | 注入上下文、动态系统提示 |
| `before_agent_reply` | LLM 前（在 inline action 后）| 消息、会话上下文 | 可返回合成回复，宣称本轮 | 提前中止或替代 LLM 回复 |
| `agent_end` | LLM 完成后 | 最终消息、元数据 | 无（只读观察）| 审计、日志、分析 |

### Tool Hooks

| Hook 名 | 触发时机 | 接收参数 | 返回值 | 用途 |
|---------|---------|---------|--------|------|
| `before_tool_call` | 工具执行前 | `{ sessionKey, toolName, params, toolId }` | `{ params? }` | 修改参数、记录调用 |
| `after_tool_call` | 工具执行后 | `{ sessionKey, toolName, result, toolId }` | `{ result? }` | 修改结果、审计、触发副作用 |
| `tool_result_persist` | 结果写入前 | 工具结果对象 | 修改后的结果对象 | 清理数据、格式转换 |

### Message Hooks

| Hook 名 | 触发时机 | 接收参数 | 用途 |
|---------|---------|---------|------|
| `message:received` | 消息到达 | `{ from, content, channelId, metadata }` | 预处理、过滤、日志 |
| `message:preprocessed` | 消息预处理后 | 处理过的消息对象 | 进一步处理 |
| `message:sending` | 消息发送前 | 待发送消息 | 修改、过滤 |
| `message:sent` | 消息已发送 | 已发送消息 | 日志、确认 |

### Lifecycle Hooks

| Hook 名 | 触发时机 | 接收参数 | 用途 |
|---------|---------|---------|------|
| `agent:bootstrap` | 代理初始化时 | `{ bootstrapFiles: string[], agentId }` | 注入启动文件 |
| `session:patch` | 会话修改时 | `{ sessionEntry, patch, cfg }` | 观察会话变化 |
| `gateway:startup` | 网关启动 | 无 | 初始化工作 |
| `gateway:shutdown` | 网关关闭 | `{ reason, restartExpectedMs }` | 清理工作 |

### Compaction Hooks

| Hook 名 | 触发时机 | 接收参数 |
|---------|---------|---------|
| `before_compaction` | 消息压缩前 | `{ messageCount, tokenCount }` |
| `after_compaction` | 消息压缩后 | `{ compactedCount, summaryLength, tokensBefore, tokensAfter }` |

---

## 三、Plugin API 完整签名

### 导出格式

```typescript
// 最简形式
export default (api: PluginAPI) => {
  // 注册 Tool、Hook 等
};

// 带元数据形式
export default {
  id: "my-plugin",
  name: "My Plugin",
  description: "What it does",
  configSchema: { /* JSON Schema */ },
  register(api: PluginAPI) {
    // 注册逻辑
  }
};
```

### api.registerTool()

```typescript
api.registerTool({
  name: "task_complete",
  description: "Mark a task as completed",
  parameters: {
    // 使用 @sinclair/typebox 的 Type.Object()
    type: "object",
    properties: {
      taskId: { type: "string" },
      timestamp: { type: "integer" }
    },
    required: ["taskId"]
  },
  async execute(toolId: string, params: Record<string, any>) {
    // params 已验证通过 JSON Schema
    // 返回 Content 数组
    return {
      content: [
        { type: "text", text: `Task ${params.taskId} completed` }
      ]
    };
  }
});
```

### api.registerHook()

```typescript
api.registerHook(
  "after_tool_call",  // hook 名
  async (event) => {
    // event.context 包含该 hook 特有的数据
    // 某些 hook 可返回值来修改行为
    return { /* 返回值结构取决于 hook 类型 */ };
  },
  { name: "my-plugin.my-hook", description: "What this hook does" }
);
```

### api.on()（类型安全的钩子注册）

```typescript
// 某些版本用 api.on() 替代 api.registerHook()
api.on("after_tool_call", async (context) => {
  // context 已型别化
});
```

### api.registerProvider()

```typescript
api.registerProvider({
  id: "my-service",
  label: "My Service",
  auth: [{
    id: "oauth",
    label: "Login with OAuth",
    kind: "oauth",
    async run(context) {
      // context.prompter, context.openUrl 等
      return {
        authProfileId: "profile-123",
        credentials: {
          accessToken: "...",
          refreshToken: "...",
          expiresAt: Date.now() + 3600000
        }
      };
    }
  }],
  // 其他配置...
});
```

---

## 四、Hook Event 数据结构

### 通用 Event 结构

```typescript
{
  type: string,          // 事件类型，如 "hook"
  action: string,        // Hook 名，如 "after_tool_call"
  sessionKey: string,    // 会话标识
  timestamp: number,     // Unix 时间戳
  messages: string[],    // 消息数组（可变）
  context: {
    // 每个 hook 的 context 结构不同，见下
  },
  trace: {
    // W3C OTEL Trace Context
  }
}
```

### after_tool_call Hook Context

```typescript
{
  sessionKey: string,
  toolId: string,
  toolName: string,      // 工具名，如 "task_complete"
  params: {
    // 工具的输入参数
  },
  result: {
    content: [
      { type: "text", text: "..." }
    ]
  }
}
```

### before_prompt_build Hook Context

```typescript
{
  agentId: string,
  sessionKey: string,
  channelId: string,
  messages: MessageEntry[]
}

// 返回值格式
{
  prependContext?: string,         // 添加到系统提示最前面
  systemPrompt?: string,           // 替换整个系统提示
  prependSystemContext?: string,   // 添加到系统提示前
  appendSystemContext?: string     // 添加到系统提示后
}
```

### message:received Hook Context

```typescript
{
  from: string,              // 发送者 ID
  content: string,           // 消息内容
  channelId: string,         // 来自哪个 Channel
  metadata: {
    senderId: string,
    senderName: string,
    guildId?: string,        // 群 ID（如果有）
    // provider-specific 字段
  }
}
```

---

## 五、Channel 集成方案

### 多 Channel 架构

OpenClaw 支持同一个 Agent 实例连接多个 Channel（飞书、Slack、QQ 等）。所有 Channel 共享：
- 同一个 Agent 大脑（SOUL.md）
- 同一份用户会话
- 同一套 Hook 和 Plugin

### QQ Channel 集成

OpenClaw 官方和社区有 QQ Bot 插件：

1. **腾讯官方**: `tencent-connect/openclaw-qqbot`
   - GitHub: https://github.com/tencent-connect/openclaw-qqbot
   - 支持官方 QQ Bot API v2

2. **社区实现**: `Mre5360/openclaw-qqbot`
   - GitHub: https://github.com/Mre5360/openclaw-qqbot
   - 同样支持 v2，维护状态可查 GitHub

### 配置方式

在 `openclaw.json`：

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

---

## 六、Scheduled Jobs（定时任务）

OpenClaw 支持两种方式实现定时：

### 方式 1：Hook + setInterval（推荐）

```typescript
// plugin/index.ts
export default (api: PluginAPI) => {
  // 每小时检查一次心情衰减
  setInterval(async () => {
    // 你的定时逻辑
  }, 3600 * 1000);
};
```

### 方式 2：使用 OpenClaw 的 scheduler 工具

OpenClaw 有内置的 `scheduler` 工具，可以让 Agent 自己安排任务。但这需要 Agent 主动调用，不适合完全自动的定时任务。

**结论**：心情衰减、主动提醒等完全自动化的任务用 Hook + setInterval 实现。

---

## 七、State & Memory 访问

### 从 Plugin 访问会话状态

Plugin 的 Hook 可以访问 `sessionKey`，但不能直接读取完整会话。获取会话内容的方法：

```typescript
// 在 before_prompt_build hook 中
api.registerHook("before_prompt_build", async (event) => {
  const { sessionKey } = event;
  // sessionKey 可用于在数据库查询相关数据
  // 但 OpenClaw 核心不提供 "获取会话内容" 的直接 API
});
```

### 最佳实践：自建小库

对于宠物状态、任务等，应该：
1. 在你的 Plugin 中自建 SQLite 库（与 OpenClaw 分离）
2. 通过 Hook 拦截事件，根据事件类型更新你的库
3. Electron 通过 REST API 读取你的库

这样 Plugin 和 Electron 共享同一个数据源，互不耦合。

---

## 八、最佳实践总结

| 需求 | 使用机制 | 原因 |
|------|---------|------|
| 宠物状态跟随工具执行 | `after_tool_call` hook | 无延迟、无 LLM 路由开销 |
| 系统提示动态注入 | `before_prompt_build` hook | 每轮 LLM 调用前注入 |
| 任务自然语言理解 | Skill 或 LLM 内置 | LLM 天然能做 |
| 拖延推演状态机 | Plugin Tool + Hook | Tool 管理状态，Hook 处理副作用 |
| QQ 接入 | Channel Plugin | 官方/社区已实现 |
| 定时任务 | setInterval in Hook | 简单可靠 |
| 自定义工具 | Plugin Tool | 类型安全，易测试 |

---

## 九、常见问题解答

### Q: Hook 是否可以修改 LLM 的最终回复？
**A**: 某些 hook（如 `before_prompt_build`）可以通过修改系统提示来间接影响回复。但无法直接修改 LLM 生成结果。

### Q: 一个工具被多个 Hook 观察，执行顺序是什么？
**A**: Hook 按注册顺序执行。Plugin 加载顺序由 `openclaw.json` 中的 plugins 数组决定。

### Q: Plugin 中的定时任务会在 OpenClaw 关闭时停止吗？
**A**: 会。用 `gateway:shutdown` hook 进行清理工作。

### Q: 能否从 Hook 中调用 Agent 的工具？
**A**: 不能直接调用。Hook 是观察者模式，不能反向驱动 Agent。如需触发工具，改用 Skill 或主动消息机制。

---

*本文档用于本项目开发参考，定期同步 OpenClaw 官方文档。*
