# QQ养鹅Agent 项目 — Claude Code 指南

## 项目概览

腾讯 AI 产品大赛赛道3（QQ Agent）的参赛项目。一个有人情味的桌面宠物 Agent，通过 QQ Bot 和 Electron 桌面端双端联动。

## 两个 OpenClaw 实例（重要！）

用户电脑上有**两个独立的 OpenClaw 实例**，不要搞混：

| | 飞书 OpenClaw | QQ OpenClaw（本项目） |
|---|---|---|
| 配置目录 | `C:\Users\KYQ20\.openclaw\` | `C:\Users\KYQ20\.openclaw-qq\` |
| Gateway 端口 | 18789 | **18810** |
| Channel | 飞书 (feishu) | **QQ Bot (openclaw-qqbot)** |
| Workspace | `C:\Users\KYQ20\.openclaw\workspace` | **`D:\KYQ\vibe_coding\qqpet\openclaw`** |
| 模型 | moonshot/kimi-k2.5 | moonshot/kimi-k2.6 |
| 用途 | 用户日常使用的飞书 Agent | **本项目开发和测试专用** |

**本项目的所有 Plugin、Skill、SOUL.md 都在 `D:\KYQ\vibe_coding\qqpet\openclaw\` 目录下。**

## 启动顺序

三个进程需要按顺序启动：

1. **Express + WebSocket** — `npm run dev`（HTTP :3000, WS :3001）
2. **OpenClaw QQ** — `openclaw dev --config-dir C:\Users\KYQ20\.openclaw-qq`（Gateway :18810）
3. **Electron 桌面宠物** — `npm run dev:electron`

## 架构

```
QQ消息 → OpenClaw (:18810, openclaw-qqbot channel)
          ↓ Plugin hooks (after_tool_call, before_prompt_build)
          ↓ fetch() HTTP 调 Express API
Express 后端 (:3000)
          ↓ 更新 SQLite + broadcast()
WebSocket (:3001)
          ↓
Electron 桌面宠物（透明窗口 + GIF 动画）
```

## 关键目录

- `server/` — Express 后端（PetEngine、WebSocket、REST API）
- `electron/` — Electron 桌面端（main/preload/renderer）
- `openclaw/` — OpenClaw 工作空间（SOUL.md、plugins、skills）
- `shared/` — TypeScript 类型和常量
- `pet_assets/` — 开发用企鹅 GIF 动画素材
- `assets/gif/` — 原始素材库（GG/MM/BB 全系列）
- `docs/` — 设计文档和 OpenClaw 参考

## 技术栈

- 后端：Node.js + Express + WebSocket (ws) + SQLite (better-sqlite3)
- 桌面端：Electron + electron-vite + React 19
- Agent：OpenClaw + Kimi K2.6
- QQ 接入：openclaw-qqbot 插件

## 用户偏好

- 中文交流
- 不要搞混两个 OpenClaw 实例
- 动画素材用原版 QQ 宠物 GIF（assets/gif/ 目录）
- 宠物默认显示不带 UI 条，状态信息在面板设置里
- 右键直接展开面板，不出菜单
