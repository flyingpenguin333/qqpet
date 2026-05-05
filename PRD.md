# 小龙虾 Agent — 产品需求文档（PRD）

> QQ 养虾 · 有人情味的个人 AI Agent
> 腾讯 PCG · QQ Agent 命题赛道 · 题目3

---

## 一、产品概述

### 1.1 一句话定位

小龙虾是一个有人情味的个人 QQ Agent——它住在你的桌面，是一个有生命的 AI 伙伴。你完成任务它就开心，你拖延它就戳你，你越努力它越活跃。

### 1.2 目标用户

**核心用户**：大学生（QQ 核心活跃群体，18-24岁）

| 属性 | 描述 |
|------|------|
| 场景 | 课程通知在 QQ 群、DDL 散落各处、拖延症普遍 |
| 痛点 | 时间管理困难、任务碎片化、缺乏执行动力 |
| 特质 | 数字原住民，习惯 QQ 社交，对桌宠/养宠物有天然好感 |
| 记忆 | QQ 宠物是 00 后集体记忆，情感基础无需教育 |

### 1.3 核心价值主张

**从被动响应到主动关怀的范式转变。** 传统 Agent 等你问才动，小龙虾主动观察你的状态，在合适时机出现，用情感驱动行为改变。

三个关键词的回应：

| 赛题要求 | 小龙虾的回应 |
|----------|-------------|
| 主动感知场景 | 宠物持续观察日程和任务状态，主动提醒即将到来的 DDL，主动发起拖延推演 |
| 情感连接与使用黏性 | 宠物生命状态与用户行为真实绑定，用户越自律宠物越活跃，形成正向循环 |
| 从被动到主动 | 任务临近时主动提醒、拖延时主动介入、专注时主动陪伴 |

### 1.4 竞品格局

| 产品 | 定位 | 情感层 | Agent 能力 | 目标用户 |
|------|------|--------|-----------|---------|
| QClaw | 开发者本地 Agent | 无 | 有 | 技术用户 |
| WorkBuddy | 企业办公自动化 | 无 | 有 | 职场用户 |
| PawPal（开源） | 桌面提醒宠物 | 有 | 无 | 通用 |
| **小龙虾 Agent** | **有人情味的个人 Agent** | **有，与 Agent 深度绑定** | **有，统一 LLM 大脑** | **学生 / 年轻用户** |

**核心差异**：现有产品要么有执行能力没有情感，要么有情感没有执行能力。小龙虾把两者真正接在一起——Agent 的每一次执行都影响宠物的状态，宠物的状态反过来激励用户继续使用。

---

## 二、系统架构

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────────┐
│                        用户界面层                                │
│                                                                 │
│  ┌───────────────┐              ┌──────────────────────────┐    │
│  │  QQ 对话框     │              │  Electron 桌面端          │    │
│  │  (聊天入口)    │              │  ┌─────────────────────┐ │    │
│  │               │              │  │  宠物动画 (Lottie)   │ │    │
│  │  自然语言输入   │              │  │  日历视图            │ │    │
│  │  任务/专注/推演 │              │  │  专注计时器          │ │    │
│  │  情感倾诉      │              │  │  拖延推演弹窗        │ │    │
│  └───────┬───────┘              │  │  Agent 状态可视化    │ │    │
│          │                      │  └─────────────────────┘ │    │
│          │ QQ Bot API            │                          │    │
│          │ (WebSocket Gateway)   │     WebSocket            │    │
└──────────┼──────────────────────┼──────────────────────────┼────┘
           │                      │                          │
           ▼                      ▼                          │
┌────────────────────────────────────────────────────────────┤    │
│                   Backend (Node.js + Express)               │    │
│                                                            │    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐ │    │
│  │ QQ Bot       │  │ WebSocket    │  │ REST API         │◄┘    │
│  │ Adapter      │  │ Server       │  │ (Electron 调用)   │     │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘     │
│         │                 │                    │               │
│         ▼                 ▼                    ▼               │
│  ┌─────────────────────────────────────────────────────┐     │
│  │              OpenClaw (统一 LLM 大脑)                │     │
│  │                                                     │     │
│  │  SOUL.md (宠物人格定义)                               │     │
│  │  ├── 任务理解 & 日程解析 Skill                       │     │
│  │  ├── 拖延推演叙事生成 Skill                          │     │
│  │  ├── 情绪感知 & 安慰 Skill                          │     │
│  │  └── 通用对话 & 工具调用 Skill                       │     │
│  └─────────────────────────────────────────────────────┘     │
│         │                 │                                    │
│         ▼                 ▼                                    │
│  ┌──────────────┐  ┌──────────────┐                           │
│  │ Pet Engine   │  │ Task Engine  │                           │
│  │ (状态计算)    │  │ (任务管理)   │                           │
│  └──────┬───────┘  └──────┬───────┘                           │
│         │                 │                                    │
│         ▼                 ▼                                    │
│  ┌──────────────────────────────────────────────────────┐    │
│  │              SQLite (better-sqlite3)                  │    │
│  │  users | pet_states | tasks | focus_sessions          │    │
│  │  simulations | simulation_steps | event_log           │    │
│  └──────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────┘
```

### 2.2 技术选型

| 层级 | 技术 | 理由 |
|------|------|------|
| Agent 核心 | OpenClaw 生态 | 复用 Skill 生态，统一 LLM 大脑，支持持续扩展 |
| QQ 接入 | QQ 机器人开放 API (qq-guild-bot) | 官方 SDK，WebSocket 网关，无需公网 webhook |
| 桌面客户端 | Electron | 成熟稳定，纯 JS/TS 生态，支持系统托盘和窗口穿透 |
| 宠物动画 | Lottie + QQ 宠物历史素材 | 旧 QQ 宠物素材复用 + AI 生成补充，Lottie 渲染流畅 |
| 实时同步 | WebSocket (ws) | QQ 事件 → 后端 → Electron 双向实时推送 |
| 数据存储 | SQLite (better-sqlite3) | 单文件数据库，同步 API，零配置，本地优先隐私安全 |
| 后端框架 | Express | 轻量，与 OpenClaw 集成方便 |

### 2.3 关键架构决策

1. **OpenClaw 作为统一大脑**：所有 LLM 调用都通过 OpenClaw，由 SOUL.md 定义宠物人格。每个功能（任务解析、推演生成、情绪感知、通用对话）都是 OpenClaw 的一个 Skill，共享同一个 LLM 上下文。

2. **双端入口，一个后端**：QQ 对话框和 Electron 桌面端都连接同一个后端。用户在 QQ 里说的话和桌面上的操作共享状态。

3. **Electron 桌面端承载视觉层**：宠物动画、日历、专注计时器、拖延推演弹窗都在 Electron 中渲染。Electron 支持窗口穿透（透明无边框窗口），实现真正的桌面宠物效果。

4. **SQLite 本地优先**：用户数据不出本机，所有状态本地持久化。隐私安全，无需服务器成本。

---

## 三、数据模型

### 3.1 核心表结构

```sql
-- 用户（QQ openid 为主键）
CREATE TABLE users (
  id              TEXT PRIMARY KEY,   -- QQ user_openid
  nickname        TEXT,
  created_at      INTEGER,            -- Unix timestamp
  last_active_at  INTEGER
);

-- 宠物状态（每用户一只宠物）
CREATE TABLE pet_states (
  user_id         TEXT PRIMARY KEY REFERENCES users(id),
  name            TEXT DEFAULT '小龙虾',
  mood            INTEGER DEFAULT 50, -- 0-100
  exp             INTEGER DEFAULT 0,  -- 累计经验值
  stage           TEXT DEFAULT 'egg', -- egg | larva | teen | adult
  current_action  TEXT DEFAULT 'idle',-- idle | working | focusing | celebrating | sad | sleeping
  updated_at      INTEGER
);

-- 任务 / 日程
CREATE TABLE tasks (
  id              TEXT PRIMARY KEY,   -- UUID
  user_id         TEXT REFERENCES users(id),
  title           TEXT NOT NULL,
  description     TEXT,
  deadline        INTEGER,            -- Unix timestamp
  status          TEXT DEFAULT 'pending', -- pending | done | overdue
  source          TEXT DEFAULT 'chat',-- chat | simulation | manual
  created_at      INTEGER,
  completed_at    INTEGER
);

-- 专注计时会话
CREATE TABLE focus_sessions (
  id              TEXT PRIMARY KEY,
  user_id         TEXT REFERENCES users(id),
  duration_min    INTEGER NOT NULL,
  started_at      INTEGER,
  ended_at        INTEGER,
  status          TEXT DEFAULT 'active', -- active | completed | cancelled
  exp_reward      INTEGER DEFAULT 0,
  mood_reward     INTEGER DEFAULT 0
);

-- 拖延推演会话
CREATE TABLE simulations (
  id              TEXT PRIMARY KEY,
  user_id         TEXT REFERENCES users(id),
  task_title      TEXT NOT NULL,
  task_deadline   INTEGER,
  free_text       TEXT,               -- 用户自由输入的紧迫描述
  current_time    INTEGER,            -- 推演开始时的时间戳
  status          TEXT DEFAULT 'active', -- active | completed | failed | abandoned
  current_step    INTEGER DEFAULT 0,
  total_steps     INTEGER,
  final_outcome   TEXT,               -- success | failed
  created_at      INTEGER,
  completed_at    INTEGER
);

-- 推演步骤
CREATE TABLE simulation_steps (
  id              TEXT PRIMARY KEY,
  simulation_id   TEXT REFERENCES simulations(id) ON DELETE CASCADE,
  step_order      INTEGER NOT NULL,
  checkpoint_name TEXT NOT NULL,       -- 如 "关掉电脑"
  do_scenario     TEXT NOT NULL,       -- 继续后的情景文字
  fail_scenario   TEXT NOT NULL,       -- 放弃后的情景文字
  user_choice     TEXT,                -- continue | giveup | NULL
  created_at      INTEGER
);

-- 事件日志（用于 Dashboard 回放和调试）
CREATE TABLE event_log (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         TEXT REFERENCES users(id),
  event_type      TEXT NOT NULL,
  payload         TEXT,               -- JSON
  created_at      INTEGER
);
```

### 3.2 宠物成长体系

#### 成长阶段

| 阶段 | 经验范围 | 外观描述 | 解锁内容 |
|------|---------|---------|---------|
| 蛋 (egg) | 0 - 99 | 一颗微微晃动的虾蛋，偶尔会冒泡泡 | 基础功能 |
| 幼体 (larva) | 100 - 299 | 小小的虾苗，眼睛大大的，动作笨拙可爱 | 可自定义名称 |
| 少年 (teen) | 300 - 599 | 身体变大，钳子开始有型，表情丰富 | 解锁皮肤选择 |
| 成体 (adult) | 600+ | 完整体，有气势的大龙虾，动作流畅帅气 | 解锁全部装扮 |

#### 心情值 (mood: 0-100)

| 心情范围 | 宠物状态 | 视觉表现 |
|---------|---------|---------|
| 80-100 | 开心 | 活跃跳跃，眼睛弯弯，周围冒爱心 |
| 60-79 | 正常 | 平静站立，偶尔眨眼 |
| 40-59 | 一般 | 有点蔫，动作变慢 |
| 20-39 | 低落 | 蹲坐着，眼神可怜 |
| 0-19 | 萎靡 | 趴着不动，冒灰色泡泡 |

#### 奖励数值体系

| 触发行为 | 心情变化 | 经验奖励 |
|---------|---------|---------|
| 完成任务打卡 | +15 | +20 |
| 专注计时完成 | +10 | +30 |
| 推演步骤选择「继续」 | +5 | +10 |
| 推演全部通过 | +25 | +50 |
| 推演中途放弃 | -10 | 0 |
| 任务逾期未完成 | -10 | 0 |
| 长时间不互动 (>4h) | -5/h | 0 |

#### 经验值设计原则

- 经验值只能用行动换，不能花钱买
- 成长是「你们一起经历的」，不是「充了多少」
- 外表可以买（皮肤/装扮/Token 消费），成长买不到

---

## 四、功能规格

### 4.1 生命系统

**目标**：宠物是用户成长的镜子，状态由真实行为驱动。

#### 状态模型

```
Pet {
  name: string          // 宠物名称（默认"小龙虾"，幼体后可自定义）
  mood: number          // 0-100，心情值
  exp: number           // 累计经验值
  stage: 'egg' | 'larva' | 'teen' | 'adult'  // 成长阶段
  currentAction: string // 当前动作状态
}
```

#### 状态变化触发

```
用户完成行为 → Pet Engine 计算心情/经验变化 → 更新 DB → WebSocket 推送到 Electron → 宠物动画切换
```

#### 自动衰减

- 每 4 小时不互动，心情 -5
- 任务超过 DDL 未完成，心情 -10
- 衰减下限为 0，不会变为负数

#### 阶段升级

- 经验达到阈值时自动升级
- 升级触发「进化动画」（闪白光 → 新外观）
- 升级时 QQ 主动通知：「小龙虾进化了！现在是[阶段名]！」

#### 动画状态映射

| currentAction | 动画描述 |
|---------------|---------|
| idle | 轻微上下弹跳，偶尔眨眼/伸懒腰 |
| working | 带着小眼镜，旁边有齿轮旋转，表示 Agent 正在执行 |
| focusing | 闭眼静坐，头上有 "..." 的气泡 |
| celebrating | 跳跃旋转，冒爱心和星星 |
| sad | 蹲坐低头，冒灰色泡泡 |
| sleeping | 趴着不动，有 ZZZ |

---

### 4.2 日程日历

**目标**：专为学生场景设计，解决「作业散落在各个群，找不到」的痛点。

#### 输入方式

1. **QQ 对话框自然语言**：用户在 QQ 里对小龙虾说「帮我把明天的高数课加到日程」，Agent 自动解析任务名称+截止时间
2. **Electron 手动添加**：在桌面日历界面直接添加
3. **推演导入**：拖延推演成功的步骤自动导入为任务

#### 自然语言解析（OpenClaw Skill）

Agent 通过 LLM 理解自然语言中的任务信息：

| 用户输入示例 | 解析结果 |
|-------------|---------|
| "明天交高数作业" | title: "高数作业", deadline: 明天 23:59 |
| "周五下午3点前交论文大纲" | title: "论文大纲", deadline: 本周五 15:00 |
| "下周一带小组讨论 PPT" | title: "小组讨论 PPT", deadline: 下周一 09:00 |
| "帮我把这个加到日程：毕业论文终稿，6月1号前" | title: "毕业论文终稿", deadline: 6月1日 23:59 |

#### 主动提醒机制

| DDL 距离 | 提醒方式 | 宠物行为 |
|----------|---------|---------|
| 24h | QQ 主动消息 | 宠物正常状态：「提醒一下，[任务名]明天就要交了」 |
| 4h | QQ 主动消息 + 桌面弹窗 | 宠物走过来戳你：「[任务名]还有4小时！要不要我帮你推演一下？」 |
| 1h | 紧急提醒 | 宠物进入焦虑状态，反复提醒 |
| 已过期 | 标记逾期，心情 -10 | 宠物伤心动画 |

#### 日历视图

- Electron 桌面端日历组件
- 按日期显示任务列表，用颜色区分紧急程度
- 点击任务可标记完成 → 宠物庆祝动画
- 支持周视图和列表视图

---

### 4.3 专注计时

**目标**：宠物陪你一起专注，完成获得奖励。

#### 触发方式

1. **QQ 对话**：「开始专注25分钟」「番茄钟」
2. **Electron 手动**：点击桌面宠物 → 选择专注时长
3. **推演建议**：推演完成后建议「现在就开始专注执行第一步？」

#### 专注流程

```
用户发起专注 → 选择时长(默认25min) → 宠物切换 focusing 状态
→ Electron 显示专注计时器（圆形进度环）
→ 计时结束 → 宠物庆祝动画 → 心情+10 经验+30
→ QQ 主动消息：「专注结束啦！休息一下吧。小龙虾为你骄傲 🦞」
```

#### 中途退出

- 用户可以随时取消专注
- 已过半时长：给予 50% 经验奖励
- 未过半：不给奖励，但也不惩罚

#### 自定义小目标

- 专注前可设置小目标：「起来走两步」「喝一杯水」
- 完成小目标额外 +5 心情

---

### 4.4 拖延症推演（核心差异化功能）

**目标**：用游戏化叙事对抗拖延，以「最小启动行动」帮用户迈出第一步。

#### 产品形态

游戏风格的弹窗界面，类似关卡推进。在 Electron 桌面端以独立窗口/模态框形式弹出。

#### 入口

1. **主动触发**：Agent 检测到任务临近但未启动，宠物走过来问「[任务名]快到了，要我帮你推演一下吗？」
2. **QQ 触发**：用户在 QQ 说「帮我推演拖延」「我不能继续摆了」
3. **手动触发**：在 Electron 任务列表中点击「推演」按钮

#### 推演输入界面

```
┌─────────────────────────────────────────────┐
│  🦞 拖延症推演                               │
│                                              │
│  任务名称：[________________________]        │
│  截止时间：[____] (Agent 自动识别则预填)      │
│                                              │
│  告诉小龙虾你的情况（选填）：                  │
│  ┌────────────────────────────────────────┐  │
│  │ 我明天早八考试！！必须睡觉了不睡觉完蛋了 │  │
│  └────────────────────────────────────────┘  │
│                                              │
│              [ 🦞 开始推演 ]                 │
│                                              │
└─────────────────────────────────────────────┘
```

#### Agent 生成推演计划

系统读取当前时间 + 用户输入的任务和自由描述，调用 OpenClaw（统一 LLM 大脑）生成一个**最小启动、最简单**的行动计划：

**短期任务**（几小时内）：生成 3-5 个即时行动步骤
- 场景：现在 12:00，用户说「12:30 前必须睡觉」
- 生成计划：① 关掉电脑 ② 把手机放到桌子上充电 ③ 刷牙洗脸 ④ 躺下闭眼

**长期任务**（几天）：生成合理的排期节点
- 场景：周三，用户说「下周一交论文，5000字」
- 生成计划：① 今晚确定大纲 ② 周四写前半部分 ③ 周五写后半部分 ④ 周六修改润色 ⑤ 周日提交

#### 推演游戏界面

```
┌─────────────────────────────────────────────┐
│  🦞 拖延症推演 · 明天早八考试               │
│                                              │
│  ① 关掉电脑           ✅ 已通过              │
│  ② 把手机放到桌上充电  ✅ 已通过              │
│  ③ 刷牙洗脸           ◀ 当前关卡 (亮起)      │
│  ④ 躺下闭眼                                  │
│                                              │
│  ┌────────────────────────────────────────┐  │
│  │  如果你现在去刷牙洗脸：                  │  │
│  │  凉凉的水拍在脸上，你瞬间清醒了几分。    │  │
│  │  看着镜子里自己疲惫但坚定的脸，          │  │
│  │  你知道明天一定能扛住考试。              │  │
│  │  小龙虾在旁边举着小牌子：你可以的！       │  │
│  └────────────────────────────────────────┘  │
│                                              │
│     [ ✊ 继续 ]          [ 😩 放弃 ]         │
│                                              │
└─────────────────────────────────────────────┘
```

#### 推演状态流转

```
                    ┌──────────┐
                    │  开始推演  │
                    └────┬─────┘
                         │ Agent 生成步骤列表
                         ▼
               ┌─────────────────┐
               │  第一关亮起      │
               │  显示继续/放弃   │
               └────────┬────────┘
                    ┌───┴───┐
              继续  │       │  放弃
               ┌────▼──┐ ┌─▼──────────┐
               │下一关  │ │ 失败结局    │
               │亮起    │ │ 按钮变为    │
               └────┬──┘ │「重新推演」 │
                    │    └────────────┘
                    │
               (循环直到最后一关)
                    │
                    ▼
           ┌──────────────────┐
           │ 🎉 恭喜你成功完成！ │
           │ 宠物庆祝动画       │
           │ 心情+25 经验+50    │
           └──────────────────┘
```

#### 选择「继续」

- 显示正向情景文字（Agent 根据用户自由输入和任务背景生成）
- 心情 +5，经验 +10
- 下一关亮起
- 循环直到最后一关

#### 选择「放弃」

- 显示失败情景文字（Agent 生成，夸张化描述放弃后的后果）
- 推演状态变为 `failed`
- 心情 -10
- 「开始推演」按钮变为「重新推演」（清空进度，重新开始）

#### 推演完成

- 显示庆祝动画和文字：「恭喜你成功完成任务！」
- 宠物切换 celebrating 状态
- 所有步骤作为任务导入日历
- QQ 主动消息：「推演完成！小龙虾为你开心，记得按照计划执行哦 🦞✨」

#### LLM Prompt 设计要点

推演生成由 OpenClaw 统一 LLM 大脑驱动，核心 Prompt 要求：

```
你是一个住在用户桌面的小龙虾宠物，用户正在拖延一个任务。
你的任务是根据用户的情况生成一个「最小启动」的行动计划。

输入：
- 任务名称：{task_title}
- 截止时间：{deadline}（距现在 {time_until}）
- 当前时间：{current_time}
- 用户的自由描述：{free_text}

规则：
1. 生成 3-5 个步骤，按执行顺序排列
2. 第一步必须极其简单（"关掉电脑""打开文档""写下第一行"）
3. 每个步骤的「继续」情景要生动具体，融入用户的真实背景
4. 每个步骤的「放弃」情景要夸张但真实，让用户感受到不做的后果
5. 语气俏皮温暖，像朋友在旁边鼓励你
6. 返回 JSON 数组
```

#### 预设模板兜底

当 LLM 调用超时或返回格式异常时，使用预设模板：

- 模板 A：学习类任务（作业/论文/考试）
- 模板 B：生活类任务（睡觉/运动/早起）
- 模板 C：通用类任务（其他）

每个模板包含 4 个通用步骤和对应的情景文字。

---

## 五、交互设计

### 5.1 双端联动

| 界面 | 作用 | 用户行为 |
|------|------|---------|
| QQ 对话框 | 主要输入入口 | 自然语言输入任务、倾诉、发起指令 |
| Electron 桌面端 | 状态展示 + 主动出现 | 看到宠物实时状态、接收提醒、触发推演、查看日历 |
| 双端实时同步 | 无缝体验 | QQ 说的话桌面立刻响应，宠物提醒 QQ 同步通知 |

### 5.2 QQ 命令参考

| 用户消息示例 | 检测意图 | 说明 |
|-------------|---------|------|
| "帮我加个任务：明天交高数作业" | TASK_ADD | Agent 解析任务名+DDL |
| "看看我的任务" | TASK_LIST | 列出待办 |
| "完成了！高数作业搞定了" | TASK_COMPLETE | 标记完成，宠物庆祝 |
| "开始专注25分钟" | FOCUS_START | 启动番茄钟 |
| "专注状态" | FOCUS_STATUS | 查看剩余时间 |
| "帮我推演拖延" / "我不想摆了" | SIM_START | 打开推演弹窗 |
| "宠物状态" | PET_STATUS | 查看宠物信息 |
| (其他任意内容) | CHAT | Agent 通用对话 |

**意图路由**：所有消息经过 OpenClaw 统一 LLM 大脑理解，而非简单关键词匹配。LLM 理解用户意图后调用对应 Skill。

### 5.3 Electron 桌面端布局

#### 主界面（桌面宠物窗口）

- **透明无边框窗口**，始终置顶，可拖动
- 宠物居中显示，下方心情条和经验进度条
- 右键宠物：弹出菜单（打开日历 / 开始专注 / 推演拖延 / 设置）
- 宠物自动行为：空闲时偶尔走动、打哈欠、看屏幕

#### 日历窗口

- 点击宠物右键菜单「日历」打开
- 左侧日历网格，右侧任务列表
- 点击任务 → 查看/编辑/标记完成
- 任务旁有「推演」按钮

#### 推演弹窗

- 独立窗口，游戏风格 UI
- 竖向排列的关卡列表
- 当前关卡高亮
- 底部显示情景文字
- 两个大按钮：「继续」「放弃」

#### 专注计时器

- 覆盖在宠物上方的圆形进度环
- 倒计时数字
- 宠物显示 focusing 状态

### 5.4 WebSocket 消息协议

Electron 桌面端通过 WebSocket 连接后端，接收实时状态推送。

#### Server → Client 消息类型

```typescript
// 宠物状态更新
{ "type": "pet.state_update", "data": { "mood": 72, "exp": 150, "stage": "larva", "current_action": "celebrating" } }

// 任务创建
{ "type": "task.created", "data": { "id": "uuid", "title": "高数作业", "deadline": 1715000000, "status": "pending" } }

// 任务完成
{ "type": "task.completed", "data": { "id": "uuid", "title": "高数作业", "pet_reward": { "mood": 15, "exp": 20 } } }

// 专注开始
{ "type": "focus.started", "data": { "duration_min": 25, "ends_at": 1715000000 } }

// 专注完成
{ "type": "focus.completed", "data": { "exp_reward": 30, "mood_reward": 10 } }

// 推演步骤
{ "type": "sim.step", "data": { "step_order": 1, "checkpoint_name": "关掉电脑", "do_scenario": "...", "fail_scenario": "..." } }

// 推演结局
{ "type": "sim.outcome", "data": { "outcome": "success", "exp_reward": 50, "mood_change": 25 } }

// 宠物动作触发
{ "type": "pet.action", "data": { "action": "celebrating" } }

// 主动提醒
{ "type": "reminder", "data": { "task_title": "高数作业", "deadline": "...", "urgency": "high" } }
```

---

## 六、API 设计

### 6.1 REST API（后端 → Electron）

```
基础 URL: http://localhost:3000/api

# 宠物
GET    /pet/:userId                    → 返回宠物当前状态
POST   /pet/:userId/action             → 设置宠物动作（调试用）

# 任务
GET    /tasks/:userId                  → 列出所有任务 (?status=pending|done)
POST   /tasks/:userId                  → 创建任务
PATCH  /tasks/:userId/:taskId          → 更新任务（标记完成等）
DELETE /tasks/:userId/:taskId          → 删除任务
GET    /tasks/:userId/calendar         → 日历视图 (?from=&to=)

# 专注
GET    /focus/:userId/active           → 获取当前活跃专注会话
POST   /focus/:userId/start            → 开始专注
POST   /focus/:userId/:sessionId/stop  → 停止专注

# 推演
GET    /simulations/:userId/active     → 获取活跃推演 + 步骤
POST   /simulations/:userId/start      → 开始推演（传入任务名+DDL+自由输入）
POST   /simulations/:userId/:simId/choose  → 选择继续/放弃
POST   /simulations/:userId/:simId/restart → 重新推演

# 事件
GET    /events/:userId                 → 获取最近 N 条事件
```

### 6.2 QQ Bot 接口

#### 接收消息

通过 QQ WebSocket 网关接收 `C2C_MESSAGE_CREATE` 事件，解析用户消息。

#### 被动回复（5秒内）

```
POST https://api.sgroup.qq.com/v2/users/{openid}/messages
Body: { content: "...", msg_type: 0, msg_id: "event_id" }
```

#### 主动消息（提醒、计时器完成）

```
POST https://api.sgroup.qq.com/v2/users/{openid}/messages
Body: { content: "...", msg_type: 0, msg_seq: N }
```

频率限制：每用户每天 45 条主动消息。

---

## 七、项目文件结构

```
qqpet/
├── server/                        # 后端
│   ├── index.ts                   # Express 入口，启动所有服务
│   ├── db.ts                      # SQLite 初始化 + 查询封装
│   ├── qq-bot.ts                  # QQ Bot WebSocket 客户端
│   ├── ws-server.ts               # WebSocket 广播服务
│   ├── command-router.ts          # 意图路由 → OpenClaw
│   ├── handlers/                  # 各功能 Handler
│   │   ├── task.handler.ts
│   │   ├── pet.handler.ts
│   │   ├── focus.handler.ts
│   │   ├── procrastination.handler.ts
│   │   └── chat.handler.ts
│   ├── services/
│   │   ├── pet-engine.ts          # 宠物状态计算引擎
│   │   ├── reminder.ts            # 主动提醒服务
│   │   └── mood-decay.ts          # 心情自动衰减
│   ├── routes/
│   │   └── api.ts                 # REST API 路由
│   └── prompts/
│       ├── soul.md                # OpenClaw SOUL.md（宠物人格）
│       ├── simulation.md          # 推演生成系统 Prompt
│       └── simulation-templates.json  # 预设推演模板
│
├── electron/                      # Electron 桌面端
│   ├── main.ts                    # Electron 主进程
│   ├── preload.ts
│   ├── renderer/                  # 渲染进程
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   ├── components/
│   │   │   ├── Pet.tsx            # 宠物显示 + Lottie 动画
│   │   │   ├── PetBar.tsx         # 心情 + 经验进度条
│   │   │   ├── TaskList.tsx       # 任务列表
│   │   │   ├── Calendar.tsx       # 日历视图
│   │   │   ├── FocusTimer.tsx     # 专注计时器（圆形进度环）
│   │   │   ├── Simulation.tsx     # 推演游戏弹窗
│   │   │   └── QQChat.tsx         # (备用) Web 模拟 QQ 聊天
│   │   ├── hooks/
│   │   │   ├── useWebSocket.ts    # WS 连接 + 自动重连
│   │   │   └── usePet.ts          # 宠物状态订阅
│   │   └── pages/
│   │       ├── Dashboard.tsx      # 宠物主界面
│   │       ├── CalendarPage.tsx   # 日历页
│   │       └── SimulationPage.tsx # 推演弹窗
│   └── assets/
│       └── animations/            # Lottie 动画文件
│           ├── idle.json
│           ├── celebrating.json
│           ├── working.json
│           ├── focusing.json
│           ├── sad.json
│           ├── sleeping.json
│           └── evolution.json     # 进化动画
│
├── shared/                        # 前后端共享
│   ├── types.ts                   # TypeScript 类型定义
│   └── constants.ts               # 常量（阶段阈值、奖励值、WS 消息类型）
│
├── .env                           # QQ_APP_ID, QQ_TOKEN, LLM 配置
├── package.json
├── tsconfig.json
└── 总设计文档.md                   # 产品设计文档（已有）
```

---

## 八、开发排期

### Phase 1：基础骨架

**目标**：后端跑通、QQ Bot 能收发消息、Electron 能显示宠物。

- 初始化项目结构（package.json, tsconfig, monorepo 配置）
- 后端 Express + SQLite + WebSocket 基础搭建
- QQ Bot Adapter：连接网关、接收消息、被动回复
- Electron 基础：透明无边框窗口、Lottie 宠物组件
- WebSocket 联通：后端 → Electron 实时推送

### Phase 2：核心功能

**目标**：四个核心功能全部实现。

- OpenClaw 集成 + SOUL.md 宠物人格定义
- Pet Engine：状态计算、经验/心情逻辑、阶段升级
- 任务模块：QQ 自然语言添加任务 + Electron 日历视图
- 专注计时器：QQ 触发 + Electron 圆形进度环
- 拖延症推演：完整游戏流程（输入 → 生成 → 关卡推进 → 结局）

### Phase 3：体验打磨

**目标**：从能用变成好用，Demo 品质。

- 宠物动画精调（利用 QQ 宠物历史素材 + AI 生成补充）
- 主动提醒机制（DDL 临近提醒、情绪感知提醒）
- 心情衰减机制
- UI 视觉打磨（配色、字体、动效过渡）
- 推演预设模板编写

### Phase 4：验收与交付

**目标**：Demo 演示 + 文档 + 视频。

- 全流程端到端测试
- Demo 数据准备（预设任务和宠物状态）
- 录制 Demo 演示视频（分屏：QQ + Electron）
- 编写产品说明文档
- 竞赛材料整理提交

---

## 九、风险与应对

| 风险 | 应对 |
|------|------|
| QQ Bot API C2C 主动消息受限（每日45条） | 优先通过 Electron 推送提醒，QQ 消息作为补充；重要提醒用 QQ，常规提醒走桌面 |
| LLM 推演生成质量不稳定 | 预设 3 套高质量模板兜底；超时 10 秒自动降级到模板 |
| QQ 宠物历史动画素材不完整 | AI 生成补充缺失状态动画；优先保证 idle/celebrating/sad 三个核心状态 |
| Electron 窗口穿透性能问题 | 限制动画帧率，复杂动画用 Lottie 而非 CSS；测试低端设备表现 |
| OpenClaw 与现有架构集成复杂度 | 先实现核心功能验证可行性，再逐步迁移到 OpenClaw 完整生态 |

---

## 十、Demo 演示方案

### 10.1 演示脚本

| 步骤 | 操作 | 展示要点 |
|------|------|---------|
| 1 | 打开电脑，宠物弹出 | 桌面宠物基础体验 |
| 2 | 宠物展示今日待办摘要 | 主动关怀——不等你问 |
| 3 | 在 QQ 发送「明天交高数作业」 | 自然语言交互 |
| 4 | Electron 日历自动同步 | 双端联动 |
| 5 | 点击任务 → 开始推演 | 拖延推演弹窗打开 |
| 6 | 填写任务+自由输入，开始推演 | 最小启动计划生成 |
| 7 | 逐关选择「继续」 | 游戏化叙事体验 |
| 8 | 推演成功，宠物庆祝 | 情感反馈 |
| 9 | 推演步骤自动导入日历 | 功能闭环 |
| 10 | 「开始专注25分钟」 | 专注计时，宠物陪伴 |

### 10.2 评委关注点

1. **主动关怀范式转变**：宠物不等用户指令，主动提醒、主动推演
2. **拖延推演差异化**：游戏化叙事对抗拖延，独此一家
3. **情感绑定**：宠物状态 = 用户行为镜像，不是装饰
4. **AI 原生性**：统一 LLM 大脑驱动所有功能，不是简单规则引擎
5. **QQ 生态契合**：QQ 宠物情感资产激活，学生用户真实场景

---

## 十一、未来迭代方向

### V2 — QQ 生态深度融合

- QQ 群信息感知：自动从课程群提取作业/通知
- QQ 空间展示宠物成长状态
- 推演内容融入用户真实背景（聊天记录摘要授权读取）

### V3 — 社交维度

- 朋友的宠物可以出现在你的桌面，共同专注
- 共享学习空间，看到彼此宠物的实时状态
- 朋友的虾在拼命，你的虾在睡觉——社交压力转化为行动动力

---

*小龙虾 Agent · 让成长被看见，让 Agent 有温度*
