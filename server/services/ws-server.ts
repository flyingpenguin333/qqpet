import { WebSocketServer, WebSocket } from "ws";
import type { WsMessage } from "../../shared/types.js";

let wss: WebSocketServer;
const clients = new Set<WebSocket>();

export function startWebSocket(port: number): WebSocketServer {
  wss = new WebSocketServer({ port });

  wss.on("connection", (ws) => {
    clients.add(ws);
    console.log(`WebSocket client connected (total: ${clients.size})`);

    ws.on("close", () => {
      clients.delete(ws);
      console.log(`WebSocket client disconnected (total: ${clients.size})`);
    });

    ws.on("error", (err) => {
      console.error("WebSocket error:", err.message);
      clients.delete(ws);
    });
  });

  console.log(`WebSocket server listening on ws://localhost:${port}`);
  return wss;
}

export function broadcast(message: WsMessage): void {
  const payload = JSON.stringify(message);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}
