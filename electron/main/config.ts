import { join, resolve } from "node:path";

export const IS_DEV = !process.env.ELECTRON_RENDERER_URL;

export const PET_WINDOW = {
  width: 200,
  height: 220,
} as const;

export const PANEL_WIDTH = 320;

export const WS_URL = "ws://localhost:3001";

export const APP_NAME = "小龙虾 Agent";

export const PRELOAD_PATH = join(__dirname, "../preload/index.cjs");

export const RENDERER_HTML_PATH = resolve(__dirname, "../renderer/index.html");

export const ASSET_PROTOCOL = "qqpet-asset";
