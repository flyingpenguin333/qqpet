import { resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  net,
  protocol,
  screen,
  Tray,
} from "electron";
import {
  APP_NAME,
  ASSET_PROTOCOL,
  IS_DEV,
  PANEL_WIDTH,
  PET_WINDOW,
  PRELOAD_PATH,
  RENDERER_HTML_PATH,
  WS_URL,
} from "./config";

let petWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let panelOpen = false;

function createPetWindow(): void {
  const workArea = screen.getPrimaryDisplay().workArea;
  petWindow = new BrowserWindow({
    width: PET_WINDOW.width,
    height: PET_WINDOW.height,
    x: Math.round(workArea.x + workArea.width - PET_WINDOW.width - 40),
    y: Math.round(workArea.y + workArea.height - PET_WINDOW.height - 40),
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    show: false,
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: "#00000000",
    alwaysOnTop: true,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  petWindow.setAlwaysOnTop(true, "floating");
  loadRenderer(petWindow);
  petWindow.once("ready-to-show", () => {
    petWindow?.showInactive();
  });
  petWindow.on("closed", () => {
    petWindow = null;
  });
}

function loadRenderer(win: BrowserWindow): void {
  const devServer = process.env.ELECTRON_RENDERER_URL;
  if (devServer) {
    void win.loadURL(devServer);
  } else {
    void win.loadFile(RENDERER_HTML_PATH);
  }
}

function togglePanel(): void {
  if (!petWindow || petWindow.isDestroyed()) return;
  panelOpen = !panelOpen;
  const workArea = screen.getPrimaryDisplay().workArea;
  const bounds = petWindow.getBounds();
  const newWidth = panelOpen
    ? PET_WINDOW.width + PANEL_WIDTH
    : PET_WINDOW.width;
  const newBounds = {
    ...bounds,
    width: newWidth,
    x: Math.min(bounds.x, workArea.width - newWidth),
  };
  petWindow.setBounds(newBounds);
  petWindow.webContents.send("panel:toggle", panelOpen);
}

function createTray(): void {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip(APP_NAME);
  tray.on("click", () => {
    tray?.popUpContextMenu();
  });
  updateTrayMenu();
}

function updateTrayMenu(): void {
  if (!tray) return;
  const template: Electron.MenuItemConstructorOptions[] = [
    { label: APP_NAME, enabled: false },
    { type: "separator" },
    {
      label: panelOpen ? "收起面板" : "展开面板",
      click: togglePanel,
    },
    {
      label: "显示宠物",
      click: () => {
        if (!petWindow) createPetWindow();
        else if (!petWindow.isVisible()) petWindow.showInactive();
      },
    },
    { type: "separator" },
    {
      label: "退出",
      click: () => app.quit(),
    },
  ];
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

// --- IPC handlers ---

function registerIpc(): void {
  ipcMain.on("pet:context-menu", () => {
    togglePanel();
  });

  ipcMain.on("pet:drag-start", () => {
    startPetDrag();
  });
  ipcMain.on("pet:drag-stop", stopPetDrag);
  ipcMain.on("panel:close", () => {
    if (panelOpen) togglePanel();
  });
}

// --- Drag ---

let dragTimer: NodeJS.Timeout | null = null;
let dragSafetyTimer: NodeJS.Timeout | null = null;
let dragOffset = { x: 0, y: 0 };

function movePetWithCursor(): void {
  if (!petWindow || petWindow.isDestroyed()) return;
  const cursor = screen.getCursorScreenPoint();
  const bounds = petWindow.getBounds();
  const workArea = screen.getDisplayNearestPoint(cursor).workArea;
  const newBounds = {
    width: bounds.width,
    height: PET_WINDOW.height,
    x: Math.min(
      Math.max(cursor.x - dragOffset.x, workArea.x),
      workArea.x + workArea.width - bounds.width
    ),
    y: Math.min(
      Math.max(cursor.y - dragOffset.y, workArea.y),
      workArea.y + workArea.height - PET_WINDOW.height
    ),
  };
  petWindow.setBounds(newBounds);
}

function startPetDrag(): void {
  if (!petWindow || petWindow.isDestroyed()) return;
  const cursor = screen.getCursorScreenPoint();
  const bounds = petWindow.getBounds();
  dragOffset = {
    x: cursor.x - bounds.x,
    y: cursor.y - bounds.y,
  };
  if (dragTimer) clearInterval(dragTimer);
  if (dragSafetyTimer) clearTimeout(dragSafetyTimer);
  movePetWithCursor();
  dragTimer = setInterval(movePetWithCursor, 16);
  dragSafetyTimer = setTimeout(stopPetDrag, 15_000);
}

function stopPetDrag(): void {
  if (dragTimer) {
    clearInterval(dragTimer);
    dragTimer = null;
  }
  if (dragSafetyTimer) {
    clearTimeout(dragSafetyTimer);
    dragSafetyTimer = null;
  }
}

// --- Protocol ---

protocol.registerSchemesAsPrivileged([
  {
    scheme: ASSET_PROTOCOL,
    privileges: { bypassCSP: true, supportFetchAPI: true },
  },
]);

app.whenReady().then(() => {
  protocol.handle(ASSET_PROTOCOL, (request) => {
    let relativePath = "";
    try {
      const url = new URL(request.url);
      relativePath = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    } catch {
      return new Response("Invalid asset URL", { status: 404 });
    }

    const base = app.isPackaged ? process.resourcesPath : process.cwd();
    const assetRoot = resolve(base, "pet_assets");
    const assetPath = resolve(assetRoot, relativePath);
    const isInsideAssetRoot =
      assetPath === assetRoot || assetPath.startsWith(`${assetRoot}${sep}`);

    if (!isInsideAssetRoot) {
      return new Response("Asset not found", { status: 404 });
    }

    return net.fetch(pathToFileURL(assetPath).href);
  });

  registerIpc();
  createPetWindow();
  createTray();

  app.on("activate", () => {
    if (!petWindow) createPetWindow();
  });
});

app.on("window-all-closed", () => {
  // keep tray alive
});
