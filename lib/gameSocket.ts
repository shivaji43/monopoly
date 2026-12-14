"use client";

import { WS_URL } from "./config";
import type { AwaySeat, ServerMessage, WireState } from "./wire";

export type SocketStatus = "connecting" | "open" | "reconnecting" | "closed";

const PING_MS = 30_000;
const BACKOFF_START_MS = 1_000;
const BACKOFF_MAX_MS = 15_000;

const pidKey = (code: string) => `monopoly:pid:${code}`;

export function readPid(code: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(pidKey(code));
}

function savePid(code: string, pid: string): void {
  window.localStorage.setItem(pidKey(code), pid);
}

export interface GameSocketHandlers {
  onWelcome: (message: Extract<ServerMessage, { t: "welcome" }>) => void;
  onState: (state: WireState) => void;
  onPresence: (online: string[], away: AwaySeat[]) => void;
  onError: (reason: string) => void;
  onStatus: (status: SocketStatus) => void;
}

/**
 * Reconnecting WebSocket client for one room.
 *
 * - resumes the seat by sending the stored `pid` on every attempt
 * - sends "ping" every 30 s; the Durable Object auto-replies "pong"
 * - backs off 1s → 2s → 4s → 8s → 15s (capped)
 * - drops any state older than the newest one already delivered
 */
export class GameSocket {
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private backoff = BACKOFF_START_MS;
  private closed = false;
  private lastVersion = -1;
  private readonly code: string;
  private readonly handlers: GameSocketHandlers;

  constructor(code: string, handlers: GameSocketHandlers) {
    this.code = code;
    this.handlers = handlers;
  }

  connect(): void {
    this.closed = false;
    this.open();
  }

  close(): void {
    this.closed = true;
    this.clearTimers();
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onclose = null;
      ws.onerror = null;
      ws.onmessage = null;
      ws.close(1000, "leaving");
    }
    this.handlers.onStatus("closed");
  }

  send(message: unknown): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(typeof message === "string" ? message : JSON.stringify(message));
    return true;
  }

  private open(): void {
    this.handlers.onStatus(this.lastVersion === -1 ? "connecting" : "reconnecting");
    const pid = readPid(this.code);
    const url = `${WS_URL}/ws/${this.code}${pid ? `?pid=${encodeURIComponent(pid)}` : ""}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.backoff = BACKOFF_START_MS;
      this.handlers.onStatus("open");
      this.startPing();
    };

    ws.onmessage = (event) => {
      // The Durable Object answers "ping" with a bare "pong" frame.
      if (event.data === "pong") return;
      if (typeof event.data !== "string") return;

      let message: ServerMessage;
      try {
        message = JSON.parse(event.data) as ServerMessage;
      } catch {
        return;
      }

      switch (message.t) {
        case "welcome":
          if (message.pid) savePid(this.code, message.pid);
          this.handlers.onWelcome(message);
          break;
        case "state":
          if (message.state.version < this.lastVersion) return;
          this.lastVersion = message.state.version;
          this.handlers.onState(message.state);
          break;
        case "presence":
          this.handlers.onPresence(message.online, message.away ?? []);
          break;
        case "error":
          this.handlers.onError(message.reason);
          break;
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) this.ws = null;
      this.clearPing();
      if (!this.closed) this.scheduleRetry();
    };

    ws.onerror = () => {
      // `onclose` follows and drives the retry.
    };
  }

  private scheduleRetry(): void {
    this.handlers.onStatus("reconnecting");
    const delay = this.backoff;
    this.backoff = Math.min(this.backoff * 2, BACKOFF_MAX_MS);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.closed) this.open();
    }, delay);
  }

  private startPing(): void {
    this.clearPing();
    this.pingTimer = setInterval(() => this.send("ping"), PING_MS);
  }

  private clearPing(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  private clearTimers(): void {
    this.clearPing();
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }
}
