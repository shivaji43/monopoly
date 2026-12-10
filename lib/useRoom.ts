"use client";

import { useCallback, useEffect, useState } from "react";
import type { GameAction } from "./types";
import type { RoomRequest, RoomSnapshot } from "./rooms";

const storageKey = (code: string) => `monopoly:room:${code}`;

export function readPlayerId(code: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(storageKey(code));
}

export function savePlayerId(code: string, playerId: string) {
  window.localStorage.setItem(storageKey(code), playerId);
}

export function clearPlayerId(code: string) {
  window.localStorage.removeItem(storageKey(code));
}

export function useRoom(code: string) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let probing = false;
    const source = new EventSource(`/api/rooms/${code}/events`);
    source.onopen = () => setConnected(true);
    source.onmessage = (event) => {
      try {
        setSnapshot(JSON.parse(event.data) as RoomSnapshot);
        setConnected(true);
        setError(null);
      } catch {
        /* ignore malformed frame */
      }
    };
    source.onerror = () => {
      setConnected(false);
      if (probing) return;
      probing = true;
      void fetch(`/api/rooms/${code}/state`, { method: "POST" })
        .then((res) => {
          if (res.status === 404) setNotFound(true);
        })
        .catch(() => undefined)
        .finally(() => {
          probing = false;
        });
    };
    return () => source.close();
  }, [code]);

  const send = useCallback(
    async (playerId: string, request: RoomRequest): Promise<string | null> => {
      try {
        const res = await fetch(`/api/rooms/${code}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ playerId, ...request }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setError(data.error ?? "Action failed");
          return data.error ?? "Action failed";
        }
        setError(null);
        return null;
      } catch {
        setError("Network error");
        return "Network error";
      }
    },
    [code],
  );

  const act = useCallback(
    (playerId: string, action: GameAction) => send(playerId, { kind: "game", action }),
    [send],
  );

  return { snapshot, connected, error, notFound, send, act };
}
