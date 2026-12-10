"use client";

import { useState } from "react";
import { BOARD_TILES } from "@/lib/board";
import type { GameAction, GameState } from "@/lib/types";
import { cn, fmt } from "@/lib/utils";
import Modal from "./Modal";

export default function AuctionModal({
  game,
  dispatch,
  humanId,
}: {
  game: GameState;
  dispatch: (a: GameAction) => void;
  humanId: string;
}) {
  const a = game.auction;
  const [amount, setAmount] = useState<number | "">("");
  if (!a) return null;

  const tile = BOARD_TILES[a.tileIndex];
  const human = game.players.find((p) => p.id === humanId)!;
  const myTurn = a.currentBidderId === humanId;
  const minBid = Math.max(2, a.highestBid + 1);
  const currentBidder = game.players.find((p) => p.id === a.currentBidderId);
  const leader = a.highestBidderId
    ? game.players.find((p) => p.id === a.highestBidderId)
    : null;

  const parsed = typeof amount === "number" ? amount : 0;
  const canBid = myTurn && parsed >= minBid && parsed <= human.cash;

  const quickBid = (n: number) => {
    const next = Math.min(human.cash, a.highestBid + n);
    if (next > a.highestBid) setAmount(next);
  };

  return (
    <Modal title={`🔨 Auction · ${tile.name}`}>
      <div className="flex flex-col gap-3">
        <div className="rounded-lg bg-slate-800 p-3 text-sm">
          <div className="flex items-center justify-between">
            <span>
              {tile.flag} {tile.name}
            </span>
            <span className="text-slate-400">
              {tile.type === "city"
                ? "Property"
                : tile.type === "airport"
                  ? "Airport"
                  : "Company"}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-slate-400">
              {leader
                ? `Highest bid: ${fmt(a.highestBid)} by ${leader.name}`
                : "No bids yet — starts at $2"}
            </span>
          </div>
        </div>

        {myTurn ? (
          <>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={amount}
                min={minBid}
                max={human.cash}
                onChange={(e) =>
                  setAmount(e.target.value === "" ? "" : Number(e.target.value))
                }
                placeholder={`Min ${fmt(minBid)}`}
                className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm outline-none focus:border-indigo-400"
              />
              <button
                onClick={() => dispatch({ type: "BID", playerId: humanId, amount: parsed })}
                disabled={!canBid}
                className="rounded-md bg-emerald-500 px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40"
              >
                Bid
              </button>
              <button
                onClick={() => dispatch({ type: "PASS_AUCTION", playerId: humanId })}
                className="rounded-md bg-rose-500 px-4 py-1.5 text-sm font-bold text-white"
              >
                Pass
              </button>
            </div>
            <div className="flex gap-1.5">
              {[10, 25, 50, 100].map((n) => (
                <button
                  key={n}
                  onClick={() => quickBid(n)}
                  className={cn(
                    "flex-1 rounded-md bg-slate-700 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-600",
                  )}
                >
                  +{fmt(n)}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-400">
              Your cash: {fmt(human.cash)}
            </p>
          </>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-lg bg-slate-800 py-4 text-sm text-slate-300">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-600 border-t-indigo-400" />
            {currentBidder?.name} is bidding…
          </div>
        )}

        <div className="flex flex-wrap gap-1">
          {a.participants.map((id) => {
            const p = game.players.find((x) => x.id === id)!;
            return (
              <span
                key={id}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  a.passed.includes(id)
                    ? "bg-slate-800 text-slate-500 line-through"
                    : "bg-slate-700 text-slate-200",
                  id === a.currentBidderId && "ring-1 ring-indigo-400",
                )}
                style={{ color: a.passed.includes(id) ? undefined : p.color }}
              >
                {p.avatar} {p.name}
              </span>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
