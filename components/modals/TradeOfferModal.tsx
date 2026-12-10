"use client";

import { BOARD_TILES } from "@/lib/board";
import type { GameAction, GameState } from "@/lib/types";
import { fmt } from "@/lib/utils";
import Modal from "./Modal";

function items(cash: number, propertyIds: number[], pardons: number): string[] {
  const list: string[] = [];
  if (cash > 0) list.push(fmt(cash));
  for (const idx of propertyIds) {
    const t = BOARD_TILES[idx];
    list.push(`${t.flag ?? ""} ${t.name}`.trim());
  }
  if (pardons > 0) list.push(`🃏 ×${pardons}`);
  return list;
}

export default function TradeOfferModal({
  game,
  dispatch,
  onCounter,
}: {
  game: GameState;
  dispatch: (a: GameAction) => void;
  onCounter: () => void;
}) {
  const pending = game.pendingTrade;
  if (!pending) return null;

  const { proposal } = pending;
  const proposer = game.players.find((p) => p.id === proposal.proposerId);
  const you = game.players.find((p) => p.id === pending.awaiting);
  const getItems = items(
    proposal.proposerCash,
    proposal.proposerProperties,
    proposal.proposerPardons,
  );
  const giveItems = items(
    proposal.partnerCash,
    proposal.partnerProperties,
    proposal.partnerPardons,
  );

  return (
    <Modal title={`🔁 Trade offer from ${proposer?.avatar ?? ""} ${proposer?.name ?? ""}`}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-emerald-500/10 p-2.5 ring-1 ring-emerald-500/30">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-emerald-300">
              You receive
            </div>
            {getItems.length ? (
              <ul className="space-y-0.5">
                {getItems.map((item) => (
                  <li key={item} className="truncate">{item}</li>
                ))}
              </ul>
            ) : (
              <div className="text-slate-500">nothing</div>
            )}
          </div>
          <div className="rounded-lg bg-rose-500/10 p-2.5 ring-1 ring-rose-500/30">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-rose-300">
              You give
            </div>
            {giveItems.length ? (
              <ul className="space-y-0.5">
                {giveItems.map((item) => (
                  <li key={item} className="truncate">{item}</li>
                ))}
              </ul>
            ) : (
              <div className="text-slate-500">nothing</div>
            )}
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-500">
          {pending.counterOf != null ? "Counter-offer · " : ""}
          Decide on behalf of {you?.avatar} {you?.name}
        </p>

        <div className="flex gap-2">
          <button
            onClick={() =>
              dispatch({ type: "RESPOND_TRADE", playerId: pending.awaiting, accept: true })
            }
            className="flex-1 rounded-lg bg-emerald-500 py-2 font-bold text-white hover:bg-emerald-400"
          >
            Accept
          </button>
          <button
            onClick={() =>
              dispatch({ type: "RESPOND_TRADE", playerId: pending.awaiting, accept: false })
            }
            className="flex-1 rounded-lg bg-rose-500 py-2 font-bold text-white hover:bg-rose-400"
          >
            Reject
          </button>
          <button
            onClick={onCounter}
            className="flex-1 rounded-lg bg-indigo-500 py-2 font-bold text-white hover:bg-indigo-400"
          >
            Negotiate
          </button>
        </div>
      </div>
    </Modal>
  );
}
