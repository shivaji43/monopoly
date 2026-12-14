"use client";

import type { GameState, PlayerState } from "@/lib/types";
import { cn, fmt } from "@/lib/utils";

function PropertyChips({ player, game }: { player: PlayerState; game: GameState }) {
  const byCountry = new Map<string, number[]>();
  for (const idx of player.properties) {
    const tile = game.map.tiles[idx];
    if (tile.type === "city" && tile.country) {
      const key = tile.country;
      if (!byCountry.has(key)) byCountry.set(key, []);
      byCountry.get(key)!.push(idx);
    }
  }
  const sorted = [...byCountry.entries()].sort(
    (a, b) =>
      (game.map.tiles[a[1][0]].price ?? 0) - (game.map.tiles[b[1][0]].price ?? 0),
  );
  return (
    <div className="flex flex-wrap gap-1">
      {sorted.map(([country, indices]) => (
        <span
          key={country}
          className="inline-flex items-center gap-0.5 rounded bg-slate-800 px-1 py-0.5 text-[9px] font-semibold"
          style={{ color: game.map.tiles[indices[0]].color }}
          title={indices.map((i) => game.map.tiles[i].name).join(", ")}
        >
          {game.map.tiles[indices[0]].flag}
          {indices.length}
        </span>
      ))}
      {player.properties.filter(
        (i) => game.map.tiles[i].type === "airport" || game.map.tiles[i].type === "company",
      ).length > 0 && (
        <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] font-semibold text-slate-300">
          ✈️⚡
          {player.properties.filter(
            (i) =>
              game.map.tiles[i].type === "airport" || game.map.tiles[i].type === "company",
          ).length}
        </span>
      )}
    </div>
  );
}

export default function PlayerSidebar({
  game,
  onSelectPlayer,
}: {
  game: GameState;
  onSelectPlayer?: (id: string) => void;
}) {
  const currentId = game.players[game.currentPlayerIndex]?.id;
  return (
    <div className="flex w-full flex-col gap-2">
      {game.players.map((p) => {
        const isCurrent = p.id === currentId && !p.bankrupt;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPlayer?.(p.id)}
            title="View details"
            className={cn(
              "cursor-pointer text-left transition hover:border-slate-500",
              "rounded-xl border bg-slate-800/70 p-2.5",
              isCurrent ? "border-indigo-400 ring-1 ring-indigo-400/50" : "border-slate-700",
              p.bankrupt && "opacity-45",
            )}
          >
            <div className="flex items-center gap-2">
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-base ring-2 ring-white/20"
                style={{ background: p.color }}
              >
                {p.avatar}
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-bold text-slate-100">
                    {p.name}
                  </span>
                  {p.isBot && (
                    <span className="rounded bg-slate-700 px-1 text-[9px] font-semibold text-slate-300">
                      BOT
                    </span>
                  )}
                  {p.inJail && !p.bankrupt && <span title="In prison">⛓️</span>}
                  {p.turnsSkipped > 0 && !p.bankrupt && (
                    <span title="On vacation">🏖️</span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  {p.bankrupt
                    ? "Bankrupt"
                    : p.pardons > 0
                      ? `🃏 ${p.pardons} pardon${p.pardons > 1 ? "s" : ""}`
                      : "\u00a0"}
                </div>
              </div>
              <div className="text-right leading-tight">
                <div className="text-sm font-bold text-emerald-300">
                  {fmt(p.cash)}
                </div>
                <div className="text-[10px] text-slate-400">cash</div>
              </div>
            </div>
            {!p.bankrupt && p.properties.length > 0 && (
              <div className="mt-1.5">
                <PropertyChips player={p} game={game} />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
