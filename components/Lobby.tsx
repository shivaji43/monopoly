"use client";

import { useState } from "react";
import type { PlayerState, RoomSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

const AVATARS = ["🦊", "🐼", "🐸", "🐵", "🦁", "🐯", "🐙", "🦄", "🐨", "🐹"];
const COLORS = [
  "#ef4444",
  "#3b82f6",
  "#22c55e",
  "#f59e0b",
  "#a855f7",
  "#ec4899",
  "#14b8a6",
  "#f97316",
];

interface DraftPlayer {
  name: string;
  avatar: string;
  color: string;
  isBot: boolean;
}

const CASH_OPTIONS = [500, 1000, 1500, 2000, 3000];

export default function Lobby({
  onStart,
}: {
  onStart: (players: PlayerState[], settings: RoomSettings) => void;
}) {
  const [count, setCount] = useState(4);
  const [players, setPlayers] = useState<DraftPlayer[]>(
    [0, 1, 2, 3].map((i) => ({
      name: i === 0 ? "You" : `Bot ${i}`,
      avatar: AVATARS[i],
      color: COLORS[i],
      isBot: i > 0,
    })),
  );
  const [startingCash, setStartingCash] = useState(1500);
  const [toggles, setToggles] = useState({
    x2Rent: true,
    evenBuild: true,
    auction: true,
    mortgage: true,
    vacationCash: false,
    noRentInPrison: false,
    teams: false,
    turnClock: true,
  });

  const setCountAndPlayers = (n: number) => {
    setCount(n);
    setPlayers((prev) => {
      const next = [...prev];
      while (next.length < n) {
        const i = next.length;
        next.push({
          name: `Bot ${i}`,
          avatar: AVATARS[i % AVATARS.length],
          color: COLORS[i % COLORS.length],
          isBot: true,
        });
      }
      return next.slice(0, n);
    });
  };

  const updatePlayer = (i: number, patch: Partial<DraftPlayer>) => {
    setPlayers((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  };

  const toggle = (key: keyof typeof toggles) =>
    setToggles((t) => ({ ...t, [key]: !t[key] }));

  const start = () => {
    const cleaned = players.map((p, i) => ({
      ...p,
      name: p.name.trim() || `Player ${i + 1}`,
    }));
    const finalPlayers: PlayerState[] = cleaned.map((p, i) => ({
      id: `p${i}`,
      name: p.name,
      color: p.color,
      avatar: p.avatar,
      cash: startingCash,
      position: 0,
      inJail: false,
      jailTurns: 0,
      pardons: 0,
      properties: [],
      buildings: {},
      mortgaged: [],
      bankrupt: false,
      isBot: p.isBot,
      turnsSkipped: 0,
      teamId: toggles.teams ? i % 2 : null,
    }));
    onStart(finalPlayers, {
      mapId: "classic",
      startingCash,
      x2Rent: toggles.x2Rent,
      evenBuild: toggles.evenBuild,
      auction: toggles.auction,
      mortgage: toggles.mortgage,
      vacationCash: toggles.vacationCash,
      noRentInPrison: toggles.noRentInPrison,
      teams: toggles.teams,
      turnClock: toggles.turnClock,
    });
  };

  const toggleLabels: { key: keyof typeof toggles; label: string; hint: string }[] = [
    { key: "x2Rent", label: "x2 Rent on Full-Set", hint: "Double base rent on unimproved full sets" },
    { key: "evenBuild", label: "Even Build", hint: "Build houses evenly across a country" },
    { key: "auction", label: "Auction", hint: "Auction declined properties from $2" },
    { key: "mortgage", label: "Mortgage", hint: "Mortgage properties for 50% value" },
    { key: "vacationCash", label: "Vacation Cash", hint: "Taxes and fines feed a jackpot" },
    { key: "noRentInPrison", label: "No Rent in Prison", hint: "Prisoners collect no rent" },
    { key: "teams", label: "Teams Mode", hint: "2v2 alliances, no rent between teammates" },
    { key: "turnClock", label: "Turn Clock", hint: "Per-turn timer" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
      <div className="text-center">
        <h1 className="text-3xl font-black tracking-tight">🎩 Monopoly</h1>
        <p className="text-sm text-slate-400">
          A Richup-inspired world-tour board game
        </p>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-slate-800 px-4 py-3">
        <span className="text-sm font-semibold">Players</span>
        <div className="flex gap-1">
          {[2, 3, 4, 5, 6, 7, 8].map((n) => (
            <button
              key={n}
              onClick={() => setCountAndPlayers(n)}
              className={cn(
                "h-8 w-8 rounded-md text-sm font-bold transition",
                count === n
                  ? "bg-indigo-500 text-white"
                  : "bg-slate-700 text-slate-300 hover:bg-slate-600",
              )}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {players.map((p, i) => (
          <div key={i} className="flex items-center gap-2 rounded-lg bg-slate-800 p-2">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg ring-2 ring-white/20"
              style={{ background: p.color }}
            >
              {p.avatar}
            </span>
            <input
              value={p.name}
              onChange={(e) => updatePlayer(i, { name: e.target.value })}
              className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm outline-none focus:border-indigo-400"
            />
            <div className="flex gap-1">
              {COLORS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  onClick={() => updatePlayer(i, { color: c })}
                  className={cn(
                    "h-5 w-5 rounded-full ring-offset-2 ring-offset-slate-800",
                    p.color === c && "ring-2 ring-white",
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
            <button
              onClick={() => updatePlayer(i, { isBot: !p.isBot })}
              title="Toggle human / bot"
              className={cn(
                "h-7 shrink-0 rounded-md px-2 text-xs font-bold",
                p.isBot ? "bg-slate-600 text-slate-300" : "bg-indigo-500 text-white",
              )}
            >
              {p.isBot ? "BOT" : "HUMAN"}
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-lg bg-slate-800 px-4 py-3">
        <span className="text-sm font-semibold">Starting Cash</span>
        <div className="flex gap-1">
          {CASH_OPTIONS.map((c) => (
            <button
              key={c}
              onClick={() => setStartingCash(c)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-bold transition",
                startingCash === c
                  ? "bg-indigo-500 text-white"
                  : "bg-slate-700 text-slate-300 hover:bg-slate-600",
              )}
            >
              ${c.toLocaleString()}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {toggleLabels.map((t) => (
          <button
            key={t.key}
            onClick={() => toggle(t.key)}
            className={cn(
              "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition",
              toggles[t.key]
                ? "border-indigo-500/60 bg-indigo-500/10"
                : "border-slate-700 bg-slate-800/50",
            )}
            title={t.hint}
          >
            <span className="text-xs font-semibold">{t.label}</span>
            <span
              className={cn(
                "relative h-5 w-9 shrink-0 rounded-full transition",
                toggles[t.key] ? "bg-indigo-500" : "bg-slate-600",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all",
                  toggles[t.key] ? "left-4" : "left-0.5",
                )}
              />
            </span>
          </button>
        ))}
      </div>

      <button
        onClick={start}
        className="rounded-xl bg-emerald-500 py-3 text-lg font-black text-white shadow-lg transition hover:bg-emerald-400 active:scale-[0.99]"
      >
        Start Game
      </button>
    </div>
  );
}
