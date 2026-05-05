import { contextBridge, ipcRenderer } from "electron";

function onChannel(channel: string, callback: (...args: unknown[]) => void) {
  const listener = (_event: Electron.IpcRendererEvent, ...args: unknown[]) =>
    callback(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const api = {
  assetUrl: (relativePath: string) =>
    `qqpet-asset://asset/${encodeURIComponent(relativePath)}`,

  petContextMenu: () => ipcRenderer.send("pet:context-menu"),
  petDragStart: () => ipcRenderer.send("pet:drag-start"),
  petDragStop: () => ipcRenderer.send("pet:drag-stop"),
  panelClose: () => ipcRenderer.send("panel:close"),

  onPanelToggle: (callback: (open: boolean) => void) =>
    onChannel("panel:toggle", (open: unknown) => callback(open as boolean)),
};

export type QqpetApi = typeof api;

contextBridge.exposeInMainWorld("qqpet", api);
