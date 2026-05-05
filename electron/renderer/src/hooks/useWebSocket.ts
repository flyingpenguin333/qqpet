import { useEffect, useRef, useCallback, useState } from "react";
import type { WsMessage } from "../../../shared/types";

export function useWebSocket(url: string) {
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(0);
  const [connected, setConnected] = useState(false);
  const handlersRef = useRef<Map<string, (data: unknown) => void>>(new Map());

  const connect = useCallback(() => {
    const ws = new WebSocket(url);

    ws.onopen = () => {
      retryRef.current = 0;
      setConnected(true);
    };

    ws.onclose = () => {
      setConnected(false);
      const delay = Math.min(1000 * 2 ** retryRef.current, 30000);
      retryRef.current++;
      setTimeout(connect, delay);
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onmessage = (event) => {
      try {
        const msg: WsMessage = JSON.parse(event.data);
        const handler = handlersRef.current.get(msg.type);
        if (handler) handler(msg.data);
      } catch {
        // ignore malformed messages
      }
    };

    wsRef.current = ws;
  }, [url]);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [connect]);

  const on = useCallback(
    (type: string, handler: (data: unknown) => void) => {
      handlersRef.current.set(type, handler);
    },
    []
  );

  const send = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return { connected, on, send };
}
