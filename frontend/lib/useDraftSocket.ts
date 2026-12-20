"use client";

import { useEffect, useRef, useState } from "react";
import type { DraftState } from "@/types/draft";

export type SocketStatus = "connecting" | "live" | "offline";

/** ws://… URL of the backend, derived from NEXT_PUBLIC_API_URL (http → ws). */
function socketUrl() {
  const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";
  return api.replace(/^http/, "ws");
}

/**
 * Subscribes to live draft updates for one half. `onState` runs with the
 * current state right after subscribing, then after every ban, pick or undo.
 * Reconnects automatically if the connection drops.
 */
export function useDraftSocket(
  halfId: number | null,
  onState: (state: DraftState) => void,
) {
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  const onStateRef = useRef(onState);

  useEffect(() => {
    onStateRef.current = onState;
  }, [onState]);

  useEffect(() => {
    if (halfId === null) return;

    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = 1000;
    let stopped = false;

    const connect = () => {
      setStatus("connecting");
      ws = new WebSocket(socketUrl());

      ws.onopen = () => {
        retryDelay = 1000;
        ws?.send(JSON.stringify({ type: "subscribe", halfId }));
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === "draft:state" && message.halfId === halfId) {
            setStatus("live");
            setError(null);
            onStateRef.current(message.state as DraftState);
          } else if (message.type === "error") {
            setError(message.message);
          }
        } catch {
          // Ignore malformed messages.
        }
      };

      ws.onclose = () => {
        if (stopped) return;
        setStatus("offline");
        retryTimer = setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 10_000);
      };
    };

    connect();

    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      ws?.close();
    };
  }, [halfId]);

  return { status, error };
}
