"use client";

import { useState } from "react";
import { BOARD_TILES } from "@/lib/board";
import type { GameAction, GameState } from "@/lib/types";
import { cn, fmt } from "@/lib/utils";
import Dice from "./Dice";

function randomDie() {
  return 1 + Math.floor(Math.random() * 6);
}

const ASSUMABLE = [
  /^Turn \d+:/,
  /^Game started\./,
  / rolls \d+ \+ \d+/,
  /pays \$[\d,]+ to the bank\.$/,
];

export default function CenterConsole({
  game,
  dispatch,
  busy,
  paused,
  canControl,
  onOpenManage,
  onOpenTrade,
  onTogglePause,
}: {
  game: GameState;
  dispatch: (a: GameAction) => void;
  busy: boolean;
  paused: boolean;
  /** true when this client may act for the current player */
  canControl: boolean;
  onOpenManage: () => void;
  onOpenTrade: () => void;
  onTogglePause?: () => void;
}) {
  const [rolling, setRolling] = useState(false);
  const p = game.players[game.currentPlayerIndex];
  const isHuman = canControl;
  const phase = game.phase;
  const tileName = BOARD_TILES[p.position].name;
  const debt = game.debt;
  const locked = busy || paused;
  const chat = game.log
    .filter((entry) => !ASSUMABLE.some((re) => re.test(entry.text)))
    .slice(-40)
    .reverse();

  const roll = () => {
    if (rolling || locked || !isHuman) return;
    setRolling(true);
    const dice: [number, number] = [randomDie(), randomDie()];
    window.setTimeout(() => {
      dispatch({ type: "ROLL_DICE", dice });
      setRolling(false);
    }, 620);
  };

  const btn =
    "rounded-lg px-3 py-1.5 text-sm font-semibold text-white shadow transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40";

  const canEndTurn =
    isHuman &&
    !locked &&
    (phase === "manage" || (phase === "roll" && game.hasRolled));

  return (
    <div className="flex h-full w-full flex-col gap-2 p-3 text-slate-100">
      {/* status header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-base ring-2 ring-white/30"
            style={{ background: p.color }}
          >
            {p.avatar}
          </span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-bold">{p.name}&apos;s turn</div>
            <div className="truncate text-[11px] text-slate-400">
              {tileName} · {fmt(p.cash)}
              {p.inJail && " · ⛓️ in prison"}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {game.settings.vacationCash && (
            <div className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/40">
              🏖️ Vacation Pot {fmt(game.vacationPot)}
            </div>
          )}
          {onTogglePause && (
            <button
              onClick={onTogglePause}
              className="rounded-md bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 sm:hidden"
            >
              {paused ? "▶ Resume" : "⏸ Pause"}
            </button>
          )}
        </div>
      </div>

      {/* dice + primary action */}
      <div className="flex items-center justify-center gap-4 rounded-lg bg-slate-800/60 py-2">
        <Dice values={game.dice} rolling={rolling} />

        <div className="flex flex-col items-stretch gap-1.5">
          {phase === "roll" && isHuman && (
            <button
              onClick={roll}
              disabled={rolling || locked}
              className={cn(btn, "bg-indigo-500 hover:bg-indigo-400")}
            >
              🎲 Roll Dice
            </button>
          )}

          {canEndTurn && (
            <button
              onClick={() => dispatch({ type: "END_TURN" })}
              className={cn(btn, "bg-slate-600 hover:bg-slate-500")}
            >
              End Turn →
            </button>
          )}

          {phase === "jail" && isHuman && (
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() => dispatch({ type: "PAY_JAIL_FINE" })}
                disabled={locked}
                className={cn(btn, "bg-amber-500 hover:bg-amber-400")}
              >
                Pay $50 Fine
              </button>
              <button
                onClick={() => dispatch({ type: "USE_PARDON" })}
                disabled={locked || p.pardons <= 0}
                className={cn(btn, "bg-emerald-500 hover:bg-emerald-400")}
              >
                Use Pardon ({p.pardons})
              </button>
              <button
                onClick={roll}
                disabled={rolling || locked}
                className={cn(btn, "bg-indigo-500 hover:bg-indigo-400")}
              >
                Roll for Doubles
              </button>
            </div>
          )}

          {phase === "buyDecision" && isHuman && game.pendingTileIndex != null && (
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() => dispatch({ type: "BUY_PROPERTY" })}
                disabled={locked || p.cash < (BOARD_TILES[game.pendingTileIndex].price ?? 0)}
                className={cn(btn, "bg-emerald-500 hover:bg-emerald-400")}
              >
                Buy for {fmt(BOARD_TILES[game.pendingTileIndex].price ?? 0)}
              </button>
              <button
                onClick={() => dispatch({ type: "DECLINE_BUY" })}
                disabled={locked}
                className={cn(btn, "bg-rose-500 hover:bg-rose-400")}
              >
                Decline{game.settings.auction ? " → Auction" : ""}
              </button>
            </div>
          )}

          {phase === "debt" && isHuman && debt && (
            <div className="flex flex-col gap-1.5">
              <div className="max-w-44 text-center text-[11px] font-semibold text-rose-300">
                Owe {fmt(debt.owed)} to{" "}
                {debt.creditorId
                  ? game.players.find((x) => x.id === debt.creditorId)?.name
                  : "the bank"}
              </div>
              <button
                onClick={() => dispatch({ type: "PAY_DEBT" })}
                disabled={locked || p.cash < debt.owed}
                className={cn(btn, "bg-emerald-500 hover:bg-emerald-400")}
              >
                Pay Debt
              </button>
              <button
                onClick={() => dispatch({ type: "DECLARE_BANKRUPTCY" })}
                disabled={locked}
                className={cn(btn, "bg-rose-500 hover:bg-rose-400")}
              >
                Declare Bankruptcy
              </button>
            </div>
          )}

          {phase === "card" && isHuman && (
            <button
              onClick={() => dispatch({ type: "DISMISS_CARD" })}
              disabled={locked}
              className={cn(btn, "bg-indigo-500 hover:bg-indigo-400")}
            >
              OK
            </button>
          )}

          {!isHuman && (
            <div className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm text-slate-300">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-500 border-t-indigo-400" />
              {p.isBot ? `${p.name} is thinking…` : `Waiting for ${p.name}…`}
            </div>
          )}
        </div>
      </div>

      {/* secondary actions */}
      {isHuman && (phase === "manage" || phase === "roll" || phase === "jail" || phase === "debt") && (
        <div className="flex justify-center gap-1.5">
          <button
            onClick={onOpenManage}
            disabled={locked}
            className={cn(btn, "bg-slate-700 hover:bg-slate-600")}
          >
            🏘️ Manage
          </button>
          <button
            onClick={onOpenTrade}
            disabled={locked}
            className={cn(btn, "bg-slate-700 hover:bg-slate-600")}
          >
            🔁 Trade
          </button>
        </div>
      )}

      {/* chat — newest first, only meaningful events */}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-lg bg-slate-950/60 p-2 text-[11px] leading-snug">
        {chat.map((entry, i) => (
          <div
            key={entry.id}
            className={cn(
              "truncate py-[1px]",
              i === 0 && "font-semibold",
              entry.tone === "good" && "text-emerald-300",
              entry.tone === "bad" && "text-rose-300",
              entry.tone === "neutral" && "text-slate-400",
              entry.tone === "info" && "text-slate-200",
            )}
            title={entry.text}
          >
            {entry.text}
          </div>
        ))}
      </div>
    </div>
  );
}
