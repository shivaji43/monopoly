"use client";

import type { GameMap } from "@/lib/types";
import { ownerOf } from "@/lib/engine";

/** Perimeter position for tile `index` on a board with `side` tiles per edge. */
function gridPosition(index: number, side: number): { row: number; col: number } {
  const max = side - 1;
  if (index === 0) return { row: 0, col: 0 };
  if (index < max) return { row: 0, col: index };
  if (index === max) return { row: 0, col: max };
  if (index < 2 * max) return { row: index - max, col: max };
  if (index === 2 * max) return { row: max, col: max };
  if (index < 3 * max) return { row: max, col: 3 * max - index };
  if (index === 3 * max) return { row: max, col: 0 };
  return { row: 4 * max - index, col: 0 };
}
import type { GameState, PlayerState } from "@/lib/types";
import Tile, { type Edge } from "./Tile";

function edgesFor(index: number, map: GameMap): Edge[] {
  const last = 4 * (map.side - 1);
  const max = map.side - 1;
  if (index === 0) return ["top", "left"];
  if (index < max) return ["top"];
  if (index === max) return ["top", "right"];
  if (index < 2 * max) return ["right"];
  if (index === 2 * max) return ["bottom", "right"];
  if (index < 3 * max) return ["bottom"];
  if (index === 3 * max) return ["bottom", "left"];
  if (index >= last) return ["left", "left"];
  return ["left"];
}

export default function Board({
  game,
  center,
  positions,
  onSelectTile,
}: {
  game: GameState;
  center: React.ReactNode;
  positions?: Record<string, number>;
  onSelectTile?: (index: number) => void;
}) {
  const side = game.map.side;
  const cell = 100 / side;
  const activePlayers = game.players.filter((p) => !p.bankrupt);
  const tokensByTile: Record<number, PlayerState[]> = {};
  for (const p of activePlayers) {
    const tile = positions?.[p.id] ?? p.position;
    (tokensByTile[tile] ??= []).push(p);
  }

  return (
    <div
      className="relative grid aspect-square w-full gap-[2px] rounded-lg border border-slate-700 bg-slate-950 p-[2px] shadow-2xl sm:gap-[3px] sm:rounded-xl sm:p-[3px]"
      style={{
        gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${side}, minmax(0, 1fr))`,
      }}
    >
      <div
        key="center"
        className="min-h-0 min-w-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900"
        style={{ gridColumn: `2 / ${side}`, gridRow: `2 / ${side}` }}
      >
        {center}
      </div>

      {game.map.tiles.map((tile) => {
        const { row, col } = gridPosition(tile.index, side);
        const owner = ownerOf(game, tile.index);
        return (
          <button
            key={tile.index}
            type="button"
            onClick={() => onSelectTile?.(tile.index)}
            className="min-h-0 min-w-0 cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            style={{ gridRowStart: row + 1, gridColumnStart: col + 1 }}
          >
            <Tile
              tile={tile}
              edges={edgesFor(tile.index, game.map)}
              owner={owner}
              buildings={owner ? (owner.buildings[tile.index] ?? 0) : 0}
              mortgaged={owner ? owner.mortgaged.includes(tile.index) : false}
            />
          </button>
        );
      })}

      {/* animated player tokens */}
      <div className="pointer-events-none absolute inset-0 z-20">
        {Object.entries(tokensByTile).flatMap(([tile, players]) => {
          const { row, col } = gridPosition(Number(tile), side);
          const spread = players.length;
          return players.map((p, i) => (
            <div
              key={p.id}
              className="absolute grid h-4 w-4 place-items-center rounded-full border-2 border-slate-950 text-[8px] shadow-md transition-[left,top] duration-150 ease-linear"
              style={{
                background: p.color,
                left: `${(col + 0.5) * cell}%`,
                top: `${(row + 0.5) * cell + (spread > 1 ? (i - (spread - 1) / 2) * 2.2 : 0)}%`,
                transform: "translate(-50%, -50%)",
              }}
              title={p.name}
            >
              {p.avatar}
            </div>
          ));
        })}
      </div>
    </div>
  );
}
