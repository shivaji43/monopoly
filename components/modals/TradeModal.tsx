"use client";

import { useState } from "react";
import { BOARD_TILES } from "@/lib/board";
import type { GameAction, GameState, PlayerState, TradeProposal } from "@/lib/types";
import { cn, fmt } from "@/lib/utils";
import Modal from "./Modal";

function tradeable(p: PlayerState): number[] {
  return p.properties.filter(
    (i) => !p.mortgaged.includes(i) && (p.buildings[i] ?? 0) === 0,
  );
}

export interface CounterDraft {
  counterOf: number;
  partnerId: string;
  giveCash: number;
  getCash: number;
  giveProps: number[];
  getProps: number[];
  givePardons: number;
  getPardons: number;
}

export default function TradeModal({
  game,
  dispatch,
  actorId,
  onClose,
  initial,
}: {
  game: GameState;
  dispatch: (a: GameAction) => void;
  actorId: string;
  onClose: () => void;
  initial?: CounterDraft | null;
}) {
  const me = game.players.find((p) => p.id === actorId)!;
  const partners = game.players.filter(
    (p) => !p.bankrupt && p.id !== actorId,
  );
  const [partnerId, setPartnerId] = useState<string | null>(
    initial?.partnerId ?? partners[0]?.id ?? null,
  );
  const [giveCash, setGiveCash] = useState(initial?.giveCash ?? 0);
  const [getCash, setGetCash] = useState(initial?.getCash ?? 0);
  const [giveProps, setGiveProps] = useState<number[]>(initial?.giveProps ?? []);
  const [getProps, setGetProps] = useState<number[]>(initial?.getProps ?? []);
  const [givePardons, setGivePardons] = useState(initial?.givePardons ?? 0);
  const [getPardons, setGetPardons] = useState(initial?.getPardons ?? 0);

  const partner = game.players.find((p) => p.id === partnerId) ?? null;
  const myTradeable = tradeable(me);
  const theirTradeable = partner ? tradeable(partner) : [];

  const toggleProp = (side: "give" | "get", idx: number) => {
    if (side === "give") {
      setGiveProps((prev) =>
        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
      );
    } else {
      setGetProps((prev) =>
        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
      );
    }
  };

  const valid =
    partner &&
    giveCash <= me.cash &&
    getCash <= partner.cash &&
    givePardons <= me.pardons &&
    getPardons <= partner.pardons &&
    (giveCash > 0 || getCash > 0 || giveProps.length > 0 || getProps.length > 0 || givePardons > 0 || getPardons > 0);

  const execute = () => {
    if (!partner || !valid) return;
    const trade: TradeProposal = {
      proposerId: actorId,
      partnerId: partner.id,
      proposerCash: giveCash,
      partnerCash: getCash,
      proposerProperties: giveProps,
      partnerProperties: getProps,
      proposerPardons: givePardons,
      partnerPardons: getPardons,
    };
    if (initial?.counterOf != null) {
      dispatch({ type: "COUNTER_TRADE", trade, counterOf: initial.counterOf });
    } else {
      dispatch({ type: "PROPOSE_TRADE", trade });
    }
    onClose();
  };

  const propChips = (
    items: number[],
    selected: number[],
    side: "give" | "get",
  ) => (
    <div className="flex flex-wrap gap-1">
      {items.length === 0 && (
        <span className="text-xs text-slate-500">No tradeable properties</span>
      )}
      {items.map((idx) => {
        const t = BOARD_TILES[idx];
        const on = selected.includes(idx);
        return (
          <button
            key={idx}
            onClick={() => toggleProp(side, idx)}
            className={cn(
              "rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition",
              on
                ? "bg-indigo-500 text-white"
                : "bg-slate-700 text-slate-300 hover:bg-slate-600",
            )}
            title={t.name}
          >
            {t.flag} {t.name}
          </button>
        );
      })}
    </div>
  );

  return (
    <Modal title="🔁 Propose a Trade" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-400">
            Trade with
          </label>
          <div className="flex flex-wrap gap-1.5">
            {partners.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setPartnerId(p.id);
                  setGiveProps([]);
                  setGetProps([]);
                }}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold",
                  partnerId === p.id
                    ? "bg-indigo-500 text-white"
                    : "bg-slate-700 text-slate-200 hover:bg-slate-600",
                )}
              >
                <span>{p.avatar}</span>
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {partner && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-slate-800 p-2.5">
              <div className="mb-2 truncate text-sm font-bold">
                {me.avatar} {me.name} gives
              </div>
              <div className="mb-1">
                <label className="text-[11px] text-slate-400">Cash</label>
                <input
                  type="number"
                  min={0}
                  max={me.cash}
                  value={giveCash}
                  onChange={(e) => setGiveCash(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-sm"
                />
              </div>
              <div className="mb-1">
                <label className="text-[11px] text-slate-400">
                  Pardons ({me.pardons})
                </label>
                <input
                  type="number"
                  min={0}
                  max={me.pardons}
                  value={givePardons}
                  onChange={(e) =>
                    setGivePardons(Math.max(0, Math.min(me.pardons, Number(e.target.value) || 0)))
                  }
                  className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-sm"
                />
              </div>
              {propChips(myTradeable, giveProps, "give")}
            </div>

            <div className="rounded-lg bg-slate-800 p-2.5">
              <div className="mb-2 truncate text-sm font-bold">
                {partner.avatar} {partner.name} gives
              </div>
              <div className="mb-1">
                <label className="text-[11px] text-slate-400">Cash</label>
                <input
                  type="number"
                  min={0}
                  max={partner.cash}
                  value={getCash}
                  onChange={(e) => setGetCash(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-sm"
                />
              </div>
              <div className="mb-1">
                <label className="text-[11px] text-slate-400">
                  Pardons ({partner.pardons})
                </label>
                <input
                  type="number"
                  min={0}
                  max={partner.pardons}
                  value={getPardons}
                  onChange={(e) =>
                    setGetPardons(Math.max(0, Math.min(partner.pardons, Number(e.target.value) || 0)))
                  }
                  className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-sm"
                />
              </div>
              {propChips(theirTradeable, getProps, "get")}
            </div>
          </div>
        )}

        <button
          onClick={execute}
          disabled={!valid}
          className="rounded-xl bg-emerald-500 py-2.5 font-bold text-white disabled:opacity-40"
        >
          {initial?.counterOf != null ? "Send Counter-Offer" : "Send Offer"}
        </button>
        <p className="text-center text-xs text-slate-500">
          Only unbuilt, unmortgaged properties can be traded. {fmt(giveCash)} ↔ {fmt(getCash)}{" "}
          · the other player must accept
        </p>
      </div>
    </Modal>
  );
}
