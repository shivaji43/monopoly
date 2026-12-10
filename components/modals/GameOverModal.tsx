"use client";

import type { GameState } from "@/lib/types";
import Modal from "./Modal";

export default function GameOverModal({
  game,
  onPlayAgain,
}: {
  game: GameState;
  onPlayAgain: () => void;
}) {
  const winners = (game.winnerIds ?? [])
    .map((id) => game.players.find((p) => p.id === id))
    .filter(Boolean) as NonNullable<(typeof game.players)[number]>[];

  return (
    <Modal title="🏆 Game Over">
      <div className="flex flex-col items-center gap-4 py-3 text-center">
        <div className="text-5xl">🏆</div>
        <div>
          <p className="text-xl font-black">
            {winners.map((w) => w.name).join(" & ")} win{winners.length === 1 ? "s" : ""}!
          </p>
          <p className="mt-1 text-sm text-slate-400">
            {winners.length > 1
              ? "Team victory — all opponents bankrupt."
              : "Last player standing."}
          </p>
        </div>
        <div className="w-full rounded-lg bg-slate-800 p-3 text-left">
          {game.players.map((p) => (
            <div key={p.id} className="flex items-center justify-between py-1 text-sm">
              <span className="flex items-center gap-2">
                <span
                  className="grid h-6 w-6 place-items-center rounded-full text-xs"
                  style={{ background: p.color }}
                >
                  {p.avatar}
                </span>
                {p.name}
                {p.bankrupt && <span className="text-xs text-rose-400">bankrupt</span>}
              </span>
            </div>
          ))}
        </div>
        <button
          onClick={onPlayAgain}
          className="rounded-xl bg-indigo-500 px-8 py-2.5 font-bold text-white hover:bg-indigo-400"
        >
          Play Again
        </button>
      </div>
    </Modal>
  );
}
