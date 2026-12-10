"use client";

import { BOARD_TILES, tileGridPosition } from "@/lib/board";
import { ownerOf } from "@/lib/engine";
import type { GameState, PlayerState } from "@/lib/types";
import Tile, { type Edge } from "./Tile";

const CELL = 100 / 11;

function edgesFor(index: number): Edge[] {
  if (index === 0) return ["top", "left"];
  if (index >= 1 && index <= 9) return ["top"];
  if (index === 10) return ["top", "right"];
  if (index >= 11 && index <= 19) return ["right"];
  if (index === 20) return ["bottom", "right"];
  if (index >= 21 && index <= 29) return ["bottom"];
  if (index === 30) return ["bottom", "left"];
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
  const activePlayers = game.players.filter((p) => !p.bankrupt);
  const tokensByTile: Record<number, PlayerState[]> = {};
  for (const p of activePlayers) {
    const tile = positions?.[p.id] ?? p.position;
    (tokensByTile[tile] ??= []).push(p);
  }

  return (
    <div className="relative grid aspect-square w-full grid-cols-11 grid-rows-11 gap-[2px] rounded-lg border border-slate-700 bg-slate-950 p-[2px] shadow-2xl sm:gap-[3px] sm:rounded-xl sm:p-[3px]">
      <div
        key="center"
        className="col-start-2 col-end-11 row-start-2 row-end-11 min-h-0 min-w-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900"
      >
        {center}
      </div>

      {BOARD_TILES.map((tile) => {
        const { row, col } = tileGridPosition(tile.index);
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
              edges={edgesFor(tile.index)}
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
          const { row, col } = tileGridPosition(Number(tile));
          const spread = players.length;
          return players.map((p, i) => (
            <div
              key={p.id}
              className="absolute grid h-4 w-4 place-items-center rounded-full border-2 border-slate-950 text-[8px] shadow-md transition-[left,top] duration-150 ease-linear"
              style={{
                background: p.color,
                left: `${(col + 0.5) * CELL}%`,
                top: `${(row + 0.5) * CELL + (spread > 1 ? (i - (spread - 1) / 2) * 2.2 : 0)}%`,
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
