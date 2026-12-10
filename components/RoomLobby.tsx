"use client";

import { useState } from "react";
import type { RoomRequest, RoomSnapshot } from "@/lib/rooms";
import type { RoomSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

const CASH_OPTIONS = [500, 1000, 1500, 2000, 3000];

const TOGGLES: { key: keyof RoomSettings; label: string }[] = [
  { key: "x2Rent", label: "x2 Rent on Full-Set" },
  { key: "evenBuild", label: "Even Build" },
  { key: "auction", label: "Auction" },
  { key: "mortgage", label: "Mortgage" },
  { key: "vacationCash", label: "Vacation Cash" },
  { key: "noRentInPrison", label: "No Rent in Prison" },
  { key: "teams", label: "Teams Mode" },
  { key: "turnClock", label: "Turn Clock" },
];

export default function RoomLobby({
  snapshot,
  meId,
  onSend,
}: {
  snapshot: RoomSnapshot;
  meId: string;
  onSend: (request: RoomRequest) => void;
}) {
  const isHost = snapshot.hostId === meId;
  const [copied, setCopied] = useState(false);
  const link =
    typeof window !== "undefined"
      ? `${window.location.origin}/room/${snapshot.code}`
      : `/room/${snapshot.code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
      <div className="text-center">
        <h1 className="text-2xl font-black">🎩 Room {snapshot.code}</h1>
        <p className="text-sm text-slate-400">
          Share this link with your friends
        </p>
      </div>

      <button
        onClick={copy}
        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-left font-mono text-xs text-slate-300 hover:border-slate-500"
        title="Copy invite link"
      >
        {copied ? "✓ Link copied" : link}
      </button>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-sm font-semibold">
            Players ({snapshot.players.length}/8)
          </span>
          {isHost && snapshot.players.length < 8 && (
            <button
              onClick={() => onSend({ kind: "addBot" })}
              className="rounded-md bg-slate-700 px-2 py-1 text-xs font-semibold hover:bg-slate-600"
            >
              + Add bot
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          {snapshot.players.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-2 rounded-lg bg-slate-800 px-2.5 py-1.5"
            >
              <span
                className="grid h-7 w-7 place-items-center rounded-full text-sm"
                style={{ background: p.color }}
              >
                {p.avatar}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {p.name}
              </span>
              {p.id === snapshot.hostId && (
                <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-bold text-indigo-300">
                  HOST
                </span>
              )}
              {p.id === meId && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  YOU
                </span>
              )}
              {p.isBot && (
                <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                  BOT
                </span>
              )}
              {isHost && p.isBot && (
                <button
                  onClick={() => onSend({ kind: "removeBot", playerId: p.id })}
                  className="text-xs text-rose-400 hover:text-rose-300"
                  title="Remove bot"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className={cn("flex flex-col gap-1.5", !isHost && "opacity-60")}>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Starting Cash</span>
          <div className="flex gap-1">
            {CASH_OPTIONS.map((cash) => (
              <button
                key={cash}
                disabled={!isHost}
                onClick={() => onSend({ kind: "settings", settings: { startingCash: cash } })}
                className={cn(
                  "rounded-md px-2 py-1 text-xs font-bold",
                  snapshot.settings.startingCash === cash
                    ? "bg-indigo-500 text-white"
                    : "bg-slate-700 text-slate-300",
                )}
              >
                ${cash.toLocaleString()}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {TOGGLES.map((t) => (
            <button
              key={t.key}
              disabled={!isHost}
              onClick={() =>
                onSend({
                  kind: "settings",
                  settings: { [t.key]: !snapshot.settings[t.key] } as Partial<RoomSettings>,
                })
              }
              className={cn(
                "flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold",
                snapshot.settings[t.key]
                  ? "border-indigo-500/60 bg-indigo-500/10"
                  : "border-slate-700 bg-slate-800/50",
              )}
            >
              {t.label}
              <span
                className={cn(
                  "relative h-4 w-8 shrink-0 rounded-full",
                  snapshot.settings[t.key] ? "bg-indigo-500" : "bg-slate-600",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all",
                    snapshot.settings[t.key] ? "left-4" : "left-0.5",
                  )}
                />
              </span>
            </button>
          ))}
        </div>
        {!isHost && (
          <p className="text-center text-[11px] text-slate-500">
            Only the host can change rules and start the game.
          </p>
        )}
      </div>

      {isHost ? (
        <button
          onClick={() => onSend({ kind: "start" })}
          disabled={snapshot.players.length < 2}
          className="rounded-xl bg-emerald-500 py-3 text-lg font-black text-white hover:bg-emerald-400 disabled:opacity-40"
        >
          {snapshot.players.length < 2
            ? "Waiting for players…"
            : "Start Game"}
        </button>
      ) : (
        <p className="rounded-xl bg-slate-800 py-3 text-center text-sm text-slate-400">
          Waiting for the host to start…
        </p>
      )}
    </div>
  );
}
