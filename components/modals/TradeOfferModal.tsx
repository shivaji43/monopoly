"use client";

import type { GameAction, GameState, PendingTrade } from "@/lib/types";
import { offerSides } from "@/lib/tradeView";
import Modal from "./Modal";

export default function TradeOfferModal({
  game,
  trade,
  dispatch,
  onCounter,
  onDismiss,
}: {
  game: GameState;
  trade: PendingTrade;
  dispatch: (a: GameAction) => void;
  onCounter: () => void;
  onDismiss: () => void;
}) {
  const proposer = game.players.find((p) => p.id === trade.proposal.proposerId);
  const { receive, give } = offerSides(game.map.tiles, trade);
  const respond = (accept: boolean) =>
    dispatch({
      type: "RESPOND_TRADE",
      playerId: trade.awaiting,
      tradeId: trade.id,
      accept,
    });

  const column = (title: string, list: string[], tone: "emerald" | "rose") => (
    <div
      className={
        tone === "emerald"
          ? "rounded-lg bg-emerald-500/10 p-2.5 ring-1 ring-emerald-500/30"
          : "rounded-lg bg-rose-500/10 p-2.5 ring-1 ring-rose-500/30"
      }
    >
      <div
        className={
          tone === "emerald"
            ? "mb-1 text-[11px] font-bold uppercase tracking-wide text-emerald-300"
            : "mb-1 text-[11px] font-bold uppercase tracking-wide text-rose-300"
        }
      >
        {title}
      </div>
      {list.length ? (
        <ul className="space-y-0.5">
          {list.map((item) => (
            <li key={item} className="truncate">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-slate-500">nothing</div>
      )}
    </div>
  );

  return (
    <Modal
      title={`🔁 Trade offer from ${proposer?.avatar ?? ""} ${proposer?.name ?? ""}`}
      onClose={onDismiss}
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2 text-sm">
          {column("You receive", receive, "emerald")}
          {column("You give", give, "rose")}
        </div>

        <p className="text-center text-[11px] text-slate-500">
          {trade.counterOf != null ? "Counter-offer · " : ""}
          Only you can answer this offer — close it to decide later from the
          trades list.
        </p>

        <div className="flex gap-2">
          <button
            onClick={() => respond(true)}
            className="flex-1 rounded-lg bg-emerald-500 py-2 font-bold text-white hover:bg-emerald-400"
          >
            Accept
          </button>
          <button
            onClick={() => respond(false)}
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
