"use client";

import { BOARD_TILES, COUNTRIES } from "@/lib/board";
import { countryCityIndices, netWorth, ownsFullSet } from "@/lib/engine";
import type { CountryId, GameState, PlayerState } from "@/lib/types";
import { fmt } from "@/lib/utils";
import Modal from "./Modal";

function groupCities(player: PlayerState): [CountryId, number[]][] {
  const map = new Map<CountryId, number[]>();
  for (const idx of player.properties) {
    const tile = BOARD_TILES[idx];
    if (tile.type === "city" && tile.country) {
      if (!map.has(tile.country)) map.set(tile.country, []);
      map.get(tile.country)!.push(idx);
    }
  }
  return [...map.entries()].sort(
    (a, b) => BOARD_TILES[a[1][0]].price! - BOARD_TILES[b[1][0]].price!,
  );
}

export default function PlayerDetailModal({
  game,
  playerId,
  onClose,
}: {
  game: GameState;
  playerId: string;
  onClose: () => void;
}) {
  const p = game.players.find((x) => x.id === playerId);
  if (!p) return null;

  const groups = groupCities(p);
  const specials = p.properties.filter((i) => {
    const t = BOARD_TILES[i];
    return t.type === "airport" || t.type === "company";
  });

  const status: string[] = [];
  if (p.bankrupt) status.push("Bankrupt");
  if (p.inJail) status.push("In prison");
  if (p.turnsSkipped > 0) status.push("On vacation");
  if (p.isBot) status.push("Bot");
  if (game.settings.teams && p.teamId != null) status.push(`Team ${p.teamId + 1}`);

  return (
    <Modal title={`${p.avatar} ${p.name}`} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-slate-800 px-2 py-2 text-center">
            <div className="text-xs text-slate-400">Cash</div>
            <div className="text-sm font-bold text-emerald-300">{fmt(p.cash)}</div>
          </div>
          <div className="rounded-lg bg-slate-800 px-2 py-2 text-center">
            <div className="text-xs text-slate-400">Net worth</div>
            <div className="text-sm font-bold">{fmt(netWorth(game, p))}</div>
          </div>
          <div className="rounded-lg bg-slate-800 px-2 py-2 text-center">
            <div className="text-xs text-slate-400">Pardons</div>
            <div className="text-sm font-bold">🃏 {p.pardons}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span
            className="rounded-full px-2 py-0.5 font-semibold"
            style={{ background: p.color, color: "#0f172a" }}
          >
            {p.color}
          </span>
          {status.length > 0 ? (
            status.map((s) => (
              <span key={s} className="rounded-full bg-slate-800 px-2 py-0.5 text-slate-300">
                {s}
              </span>
            ))
          ) : (
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-slate-300">
              Active
            </span>
          )}
        </div>

        {p.properties.length === 0 ? (
          <p className="rounded-lg bg-slate-800/60 px-3 py-3 text-center text-sm text-slate-400">
            No properties yet.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {groups.map(([country, indices]) => {
              const c = COUNTRIES[country];
              const all = countryCityIndices(country);
              const owned = all.filter((i) => p.properties.includes(i)).length;
              const full = ownsFullSet(game, p.id, country);
              return (
                <div key={country}>
                  <div className="mb-1 flex items-center gap-1.5 text-sm font-bold" style={{ color: c.color }}>
                    <span>{c.flag}</span>
                    {c.name}
                    <span className={`text-xs font-normal ${full ? "text-emerald-400" : "text-slate-400"}`}>
                      {full ? "full set ✓" : `${owned}/${all.length}`}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {indices.map((idx) => {
                      const t = BOARD_TILES[idx];
                      const b = p.buildings[idx] ?? 0;
                      const mortgaged = p.mortgaged.includes(idx);
                      const level =
                        b === 5 ? "Hotel" : b === 0 ? "No building" : `${b} house${b > 1 ? "s" : ""}`;
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg bg-slate-800/70 px-2 py-1.5 text-sm"
                        >
                          <span className="truncate">{t.name}</span>
                          <span
                            className={
                              mortgaged
                                ? "text-xs font-semibold text-rose-300"
                                : "text-xs text-slate-300"
                            }
                          >
                            {mortgaged ? "Mortgaged" : level}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {specials.length > 0 && (
              <div>
                <div className="mb-1 text-sm font-bold text-slate-300">
                  ✈️ Airports & ⚡ Companies
                </div>
                <div className="flex flex-col gap-1">
                  {specials.map((idx) => {
                    const t = BOARD_TILES[idx];
                    const mortgaged = p.mortgaged.includes(idx);
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-lg bg-slate-800/70 px-2 py-1.5 text-sm"
                      >
                        <span>
                          {t.type === "airport" ? "✈️" : "⚡"} {t.name}
                        </span>
                        <span
                          className={
                            mortgaged
                              ? "text-xs font-semibold text-rose-300"
                              : "text-xs text-slate-400"
                          }
                        >
                          {mortgaged ? "Mortgaged" : "Active"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
