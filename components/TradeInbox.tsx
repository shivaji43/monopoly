"use client";

import type { GameState, PendingTrade } from "@/lib/types";
import { offerSides } from "@/lib/tradeView";
import { cn } from "@/lib/utils";

function ItemList({ list, empty }: { list: string[]; empty: string }) {
  if (list.length === 0) {
    return <span className="text-slate-500">{empty}</span>;
  }
  return <>{list.join(", ")}</>;
}

function OfferCard({
  game,
  trade,
  onReview,
  onAccept,
  onReject,
  onNegotiate,
}: {
  game: GameState;
  trade: PendingTrade;
  onReview: () => void;
  onAccept: () => void;
  onReject: () => void;
  onNegotiate: () => void;
}) {
  const proposer = game.players.find((p) => p.id === trade.proposal.proposerId);
  const { receive, give } = offerSides(game.map.tiles, trade);

  return (
    <div className="rounded-lg border border-indigo-500/40 bg-slate-800/70 p-2">
      <button
        onClick={onReview}
        className="mb-1 flex w-full items-center gap-1 text-left text-xs font-bold"
      >
        <span>{proposer?.avatar}</span>
        <span className="truncate">{proposer?.name}</span>
        {trade.counterOf != null && (
          <span className="ml-auto shrink-0 rounded bg-indigo-500/30 px-1 text-[10px] font-semibold text-indigo-200">
            counter
          </span>
        )}
      </button>
      <div className="mb-2 space-y-0.5 text-[11px] leading-tight">
        <div className="text-emerald-300">
          + <ItemList list={receive} empty="nothing" />
        </div>
        <div className="text-rose-300">
          − <ItemList list={give} empty="nothing" />
        </div>
      </div>
      <div className="flex gap-1">
        <button
          onClick={onAccept}
          className="flex-1 rounded bg-emerald-500 py-1 text-[11px] font-bold text-white hover:bg-emerald-400"
        >
          Accept
        </button>
        <button
          onClick={onReject}
          className="flex-1 rounded bg-rose-500 py-1 text-[11px] font-bold text-white hover:bg-rose-400"
        >
          Reject
        </button>
        <button
          onClick={onNegotiate}
          className="flex-1 rounded bg-indigo-500 py-1 text-[11px] font-bold text-white hover:bg-indigo-400"
        >
          Counter
        </button>
      </div>
    </div>
  );
}

export default function TradeInbox({
  game,
  incoming,
  outgoing,
  onReview,
  onAccept,
  onReject,
  onNegotiate,
  className,
}: {
  game: GameState;
  incoming: PendingTrade[];
  outgoing: PendingTrade[];
  onReview: (trade: PendingTrade) => void;
  onAccept: (trade: PendingTrade) => void;
  onReject: (trade: PendingTrade) => void;
  onNegotiate: (trade: PendingTrade) => void;
  className?: string;
}) {
  if (incoming.length === 0 && outgoing.length === 0) return null;

  return (
    <section
      className={cn(
        "rounded-xl border border-slate-800 bg-slate-900 p-2",
        className,
      )}
    >
      <div className="mb-1.5 flex items-center justify-between px-0.5">
        <h2 className="text-[11px] font-black uppercase tracking-wide text-slate-400">
          🔁 Trades
        </h2>
        <span className="text-[11px] text-slate-500">
          {incoming.length} to answer · {outgoing.length} sent
        </span>
      </div>

      {incoming.length > 0 && (
        <div className="mb-1.5 space-y-1.5">
          {incoming.map((trade) => (
            <OfferCard
              key={trade.id}
              game={game}
              trade={trade}
              onReview={() => onReview(trade)}
              onAccept={() => onAccept(trade)}
              onReject={() => onReject(trade)}
              onNegotiate={() => onNegotiate(trade)}
            />
          ))}
        </div>
      )}

      {outgoing.length > 0 && (
        <ul className="space-y-1 px-0.5">
          {outgoing.map((trade) => {
            const partner = game.players.find((p) => p.id === trade.awaiting);
            const { receive } = offerSides(game.map.tiles, trade);
            return (
              <li
                key={trade.id}
                className="flex items-center gap-1 text-[11px] text-slate-400"
              >
                <span className="shrink-0">
                  ⏳ {partner?.avatar} {partner?.name}
                </span>
                <span className="truncate text-slate-500">
                  · you get {receive.join(", ") || "nothing"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
