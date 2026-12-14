"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";
import type { RoomSettings } from "@/lib/types";
import type { AwaySeat, WirePlayer } from "@/lib/wire";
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

interface MapSummary {
  id: string;
  name: string;
  description: string;
  tiles: number;
  cities: number;
}

export default function RoomLobby({
  code,
  players,
  settings,
  hostSeat,
  seatId,
  online,
  away,
  onSend,
}: {
  code: string;
  players: WirePlayer[];
  settings: RoomSettings;
  hostSeat: string | null;
  seatId: string;
  online: string[];
  away: AwaySeat[];
  onSend: (message: Record<string, unknown> & { t: string }) => void;
}) {
  const isHost = hostSeat === seatId;
  const [copied, setCopied] = useState(false);
  // Drives the countdown; the server owns the actual deadline.
  const [maps, setMaps] = useState<MapSummary[]>([]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/maps`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { maps?: MapSummary[] } | null) => {
        if (!cancelled && data?.maps) setMaps(data.maps);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const link =
    typeof window !== "undefined" ? `${window.location.origin}/room/${code}` : `/room/${code}`;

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
        <h1 className="text-2xl font-black">🎩 Room {code}</h1>
        <p className="text-sm text-slate-400">Share this link with your friends</p>
      </div>

      <button
        onClick={copy}
        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-left font-mono text-xs text-slate-300 hover:border-slate-500"
        title="Copy invite link"
      >
        {copied ? "✓ Link copied" : link}
      </button>

      <div>
        <span className="mb-1 block text-sm font-semibold">
          Players ({players.length}/8)
        </span>
        <div className="flex flex-col gap-1.5">
          {players.map((player) => {
            const connected = online.includes(player.seatId);
            const awaySeat = away.find((a) => a.seatId === player.seatId);
            const left = awaySeat ? Math.max(0, awaySeat.deadline - now) : 0;
            const canGrant =
              !!awaySeat && left <= 60_000 && !connected && player.seatId !== seatId;
            return (
              <div
                key={player.seatId}
                className="flex items-center gap-2 rounded-lg bg-slate-800 px-2.5 py-1.5"
              >
                <span
                  className={cn(
                    "grid h-7 w-7 place-items-center rounded-full text-sm",
                    !connected && "opacity-40",
                  )}
                  style={{ background: player.color }}
                >
                  {player.avatar}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {player.name}
                </span>
                {!connected && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                    RECONNECTING {Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}
                  </span>
                )}
                {canGrant && (
                  <button
                    onClick={() => onSend({ t: "grant_time", seatId: player.seatId })}
                    className="rounded bg-indigo-500 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-indigo-400"
                    title="Give this player one more minute to return"
                  >
                    +1 min
                  </button>
                )}
                {player.seatId === hostSeat && (
                  <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-bold text-indigo-300">
                    HOST
                  </span>
                )}
                {player.seatId === seatId && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    YOU
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {away.some((a) => a.seatId !== seatId) && (
          <p className="mt-1 text-center text-[11px] text-amber-300/80">
            Offline players are removed after 3 minutes unless someone grants extra time.
          </p>
        )}
      </div>

      {maps.length > 0 && (
        <div className={cn("flex flex-col gap-1.5", !isHost && "opacity-60")}>
          <span className="text-sm font-semibold">Map</span>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {maps.map((map) => (
              <button
                key={map.id}
                disabled={!isHost}
                onClick={() => onSend({ t: "settings", settings: { mapId: map.id } })}
                className={cn(
                  "rounded-lg border px-2.5 py-2 text-left",
                  settings.mapId === map.id
                    ? "border-indigo-500 bg-indigo-500/15"
                    : "border-slate-700 bg-slate-800/50",
                )}
                title={map.description}
              >
                <div className="text-xs font-bold">{map.name}</div>
                <div className="text-[10px] text-slate-400">
                  {map.tiles} tiles · {map.cities} cities
                </div>
              </button>
            ))}
          </div>
          {!isHost && (
            <p className="text-[11px] text-slate-500">Only the host can change the map.</p>
          )}
        </div>
      )}

      <div className={cn("flex flex-col gap-1.5", !isHost && "opacity-60")}>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Starting Cash</span>
          <div className="flex gap-1">
            {CASH_OPTIONS.map((cash) => (
              <button
                key={cash}
                disabled={!isHost}
                onClick={() => onSend({ t: "settings", settings: { startingCash: cash } })}
                className={cn(
                  "rounded-md px-2 py-1 text-xs font-bold",
                  settings.startingCash === cash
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
          {TOGGLES.map((toggle) => (
            <button
              key={toggle.key}
              disabled={!isHost}
              onClick={() =>
                onSend({
                  t: "settings",
                  settings: { [toggle.key]: !settings[toggle.key] } as Partial<RoomSettings>,
                })
              }
              className={cn(
                "flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold",
                settings[toggle.key]
                  ? "border-indigo-500/60 bg-indigo-500/10"
                  : "border-slate-700 bg-slate-800/50",
              )}
            >
              {toggle.label}
              <span
                className={cn(
                  "relative h-4 w-8 shrink-0 rounded-full",
                  settings[toggle.key] ? "bg-indigo-500" : "bg-slate-600",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all",
                    settings[toggle.key] ? "left-4" : "left-0.5",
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
          onClick={() => onSend({ t: "start" })}
          disabled={players.length < 2}
          className="rounded-xl bg-emerald-500 py-3 text-lg font-black text-white hover:bg-emerald-400 disabled:opacity-40"
        >
          {players.length < 2 ? "Waiting for players…" : "Start Game"}
        </button>
      ) : (
        <p className="rounded-xl bg-slate-800 py-3 text-center text-sm text-slate-400">
          Waiting for the host to start…
        </p>
      )}
    </div>
  );
}
