"use client";

import type { GameAction, GameState } from "@/lib/types";
import Modal from "./Modal";

export default function CardModal({
  game,
  dispatch,
}: {
  game: GameState;
  dispatch: (a: GameAction) => void;
}) {
  const card = game.drawnCard;
  if (!card) return null;
  const isTreasure = card.deck === "treasure";
  return (
    <Modal title={isTreasure ? "🎁 Treasure Card" : "❓ Surprise Card"}>
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <div
          className="grid h-24 w-40 place-items-center rounded-xl border-2 text-4xl shadow-lg"
          style={{
            borderColor: isTreasure ? "#f59e0b" : "#6366f1",
            background: isTreasure ? "rgba(245,158,11,0.12)" : "rgba(99,102,241,0.12)",
          }}
        >
          {isTreasure ? "🎁" : "❓"}
        </div>
        <p className="max-w-sm text-base leading-snug text-slate-200">{card.text}</p>
        <button
          onClick={() => dispatch({ type: "DISMISS_CARD" })}
          className="rounded-lg bg-indigo-500 px-8 py-2 font-bold text-white hover:bg-indigo-400"
        >
          OK
        </button>
      </div>
    </Modal>
  );
}
