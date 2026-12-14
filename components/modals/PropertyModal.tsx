"use client";

import { COUNTRIES } from "@/lib/board";
import { mapCityIndices, ownsFullSet } from "@/lib/engine";
import type { GameAction, GameState, PlayerState } from "@/lib/types";
import { fmt } from "@/lib/utils";
import Modal from "./Modal";

function groupStyle(game: GameState, key: string, indices: number[]) {
  if (key in COUNTRIES) return COUNTRIES[key as keyof typeof COUNTRIES];
  const tile = game.map.tiles[indices[0]];
  return { name: tile.name, flag: tile.flag ?? "📍", color: tile.color ?? "#94a3b8" };
}

function cityGroup(game: GameState, p: PlayerState): [string, number[]][] {
  const map = new Map<string, number[]>();
  for (const idx of p.properties) {
    const t = game.map.tiles[idx];
    if (t.type === "city" && t.country) {
      if (!map.has(t.country)) map.set(t.country, []);
      map.get(t.country)!.push(idx);
    }
  }
  return [...map.entries()].sort(
    (a, b) => (game.map.tiles[a[1][0]].price ?? 0) - (game.map.tiles[b[1][0]].price ?? 0),
  );
}

export default function PropertyModal({
  game,
  dispatch,
  playerId,
  onClose,
}: {
  game: GameState;
  dispatch: (a: GameAction) => void;
  playerId: string;
  onClose: () => void;
}) {
  const p = game.players.find((x) => x.id === playerId)!;
  const inDebt = game.phase === "debt" && !!game.debt && p.id === game.players[game.currentPlayerIndex].id;
  const creditor = game.debt?.creditorId
    ? game.players.find((x) => x.id === game.debt!.creditorId)?.name
    : null;
  const groups = cityGroup(game, p);
  const specials = p.properties.filter(
    (i) => game.map.tiles[i].type === "airport" || game.map.tiles[i].type === "company",
  );

  const buildable = (idx: number): boolean => {
    const t = game.map.tiles[idx];
    if (t.type !== "city" || p.mortgaged.includes(idx)) return false;
    if (!ownsFullSet(game, p.id, t.country!)) return false;
    const b = p.buildings[idx] ?? 0;
    if (b >= 5) return false;
    if (game.settings.evenBuild) {
      const levels = mapCityIndices(game, t.country!).map((i) => p.buildings[i] ?? 0);
      if (b !== Math.min(...levels)) return false;
    }
    return p.cash >= (t.buildCost ?? 0);
  };

  const sellable = (idx: number): boolean => {
    const t = game.map.tiles[idx];
    if (t.type !== "city") return false;
    const b = p.buildings[idx] ?? 0;
    if (b <= 0) return false;
    if (game.settings.evenBuild) {
      const levels = mapCityIndices(game, t.country!).map((i) => p.buildings[i] ?? 0);
      if (b !== Math.max(...levels)) return false;
    }
    return true;
  };

  return (
    <Modal title={`🏘️ ${p.name}'s Properties`} onClose={onClose}>
      {inDebt && game.debt && (
        <div className="mb-2 rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-500/40">
          You owe {fmt(game.debt.owed)} — sell buildings (half build cost) or
          properties (half price). Proceeds go straight to{" "}
          {creditor ?? "the bank"}.
        </div>
      )}
      <div className="mb-3 flex items-center justify-between rounded-lg bg-slate-800 px-3 py-2">
        <span className="text-sm font-semibold">Cash</span>
        <span className="text-sm font-bold text-emerald-300">{fmt(p.cash)}</span>
      </div>

      <div className="flex flex-col gap-4">
        {groups.map(([country, indices]) => {
          const c = groupStyle(game, country, indices);
          return (
            <div key={country}>
              <div className="mb-1 flex items-center gap-1.5 text-sm font-bold" style={{ color: c.color }}>
                <span>{c.flag}</span>
                {c.name}
                <span className="text-xs font-normal text-slate-400">
                  ({ownsFullSet(game, p.id, country) ? "full set ✓" : `${indices.length}/${mapCityIndices(game, country).length}`})
                </span>
              </div>
              <div className="flex flex-col gap-1">
                {indices.map((idx) => {
                  const t = game.map.tiles[idx];
                  const b = p.buildings[idx] ?? 0;
                  const mortgaged = p.mortgaged.includes(idx);
                  return (
                    <div key={idx} className="flex items-center gap-2 rounded-lg bg-slate-800/70 px-2 py-1.5">
                      <span className="text-lg">{t.flag}</span>
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="truncate text-sm font-semibold">{t.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {mortgaged
                            ? "Mortgaged"
                            : b === 0
                              ? `Rent ${fmt(t.rent!.base)}`
                              : b === 5
                                ? "🏨 Hotel"
                                : `${"🏠".repeat(b)}`}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        {buildable(idx) && (
                          <button
                            onClick={() => dispatch({ type: "BUILD", tileIndex: idx })}
                            className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                          >
                            Build {fmt(t.buildCost ?? 0)}
                          </button>
                        )}
                        {sellable(idx) && (
                          <button
                            onClick={() => dispatch({ type: "SELL_BUILDING", tileIndex: idx })}
                            className="rounded bg-amber-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-amber-500"
                          >
                            Sell {fmt(Math.round((t.buildCost ?? 0) / 2))}
                          </button>
                        )}
                        {inDebt && b === 0 && !mortgaged && (
                          <button
                            onClick={() => dispatch({ type: "SELL_PROPERTY", tileIndex: idx })}
                            className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-500"
                          >
                            Sell {fmt(Math.floor((t.price ?? 0) / 2))}
                          </button>
                        )}
                        {game.settings.mortgage && !mortgaged && b === 0 && (
                          <button
                            onClick={() => dispatch({ type: "MORTGAGE", tileIndex: idx })}
                            className="rounded bg-slate-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-slate-500"
                          >
                            Mortgage
                          </button>
                        )}
                        {mortgaged && (
                          <button
                            onClick={() => dispatch({ type: "UNMORTGAGE", tileIndex: idx })}
                            disabled={p.cash < Math.round((t.mortgageValue ?? 0) * 1.1)}
                            className="rounded bg-sky-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-500 disabled:opacity-40"
                          >
                            Unmortgage {fmt(Math.round((t.mortgageValue ?? 0) * 1.1))}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {specials.length > 0 && (
          <div>
            <div className="mb-1 text-sm font-bold text-slate-300">✈️ Airports & ⚡ Companies</div>
            <div className="flex flex-col gap-1">
              {specials.map((idx) => {
                const t = game.map.tiles[idx];
                const mortgaged = p.mortgaged.includes(idx);
                return (
                  <div key={idx} className="flex items-center gap-2 rounded-lg bg-slate-800/70 px-2 py-1.5">
                    <span className="text-lg">{t.type === "airport" ? "✈️" : "⚡"}</span>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="truncate text-sm font-semibold">{t.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {mortgaged ? "Mortgaged" : "Income property"}
                      </div>
                    </div>
                    {inDebt && !mortgaged && (
                      <button
                        onClick={() => dispatch({ type: "SELL_PROPERTY", tileIndex: idx })}
                        className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-500"
                      >
                        Sell {fmt(Math.floor((t.price ?? 0) / 2))}
                      </button>
                    )}
                    {game.settings.mortgage && !mortgaged && (
                      <button
                        onClick={() => dispatch({ type: "MORTGAGE", tileIndex: idx })}
                        className="rounded bg-slate-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-slate-500"
                      >
                        Mortgage
                      </button>
                    )}
                    {mortgaged && (
                      <button
                        onClick={() => dispatch({ type: "UNMORTGAGE", tileIndex: idx })}
                        disabled={p.cash < Math.round((t.mortgageValue ?? 0) * 1.1)}
                        className="rounded bg-sky-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-500 disabled:opacity-40"
                      >
                        Unmortgage {fmt(Math.round((t.mortgageValue ?? 0) * 1.1))}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
