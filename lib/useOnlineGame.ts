"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameSocket, type SocketStatus } from "./gameSocket";
import type { GameAction, GameState, RoomSettings } from "./types";
import { toGameState, toWireAction, type AwaySeat, type WireState } from "./wire";

export interface OnlineGame {
  /** Game in the shape the board/components render. */
  state: GameState | null;
  /** Raw wire state: carries `version`, `paused` and `hostSeat`. */
  wire: WireState | null;
  seatId: string | null;
  online: string[];
  away: AwaySeat[];
  status: SocketStatus;
  error: string | null;
  join: (name: string) => void;
  send: (action: GameAction) => void;
  sendRaw: (message: Record<string, unknown> & { t: string }) => void;
  clearError: () => void;
}

export function useOnlineGame(code: string): OnlineGame {
  const [wire, setWire] = useState<WireState | null>(null);
  const [seatId, setSeatId] = useState<string | null>(null);
  const [online, setOnline] = useState<string[]>([]);
  const [away, setAway] = useState<AwaySeat[]>([]);
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<GameSocket | null>(null);

  useEffect(() => {
    const socket = new GameSocket(code, {
      onWelcome: (message) => setSeatId(message.seatId),
      onState: (state) => {
        setWire(state);
        setError(null);
      },
      onPresence: (nextOnline, nextAway) => {
        setOnline(nextOnline);
        setAway(nextAway);
      },
      onError: setError,
      onStatus: setStatus,
    });
    socketRef.current = socket;
    socket.connect();
    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [code]);

  const join = useCallback((name: string) => {
    setError(null);
    socketRef.current?.send({ t: "join", name: name.trim() });
  }, []);

  const send = useCallback((action: GameAction) => {
    const message = toWireAction(action);
    if (!message) return;
    setError(null);
    socketRef.current?.send(message);
  }, []);

  const sendRaw = useCallback((message: Record<string, unknown> & { t: string }) => {
    setError(null);
    socketRef.current?.send(message);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const state = useMemo(() => (wire ? toGameState(wire) : null), [wire]);

  return { state, wire, seatId, online, away, status, error, join, send, sendRaw, clearError };
}

export type { RoomSettings };
