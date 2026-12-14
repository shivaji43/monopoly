"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Board from "@/components/Board";
import CenterConsole from "@/components/CenterConsole";
import PlayerSidebar from "@/components/PlayerSidebar";
import TradeInbox from "@/components/TradeInbox";
import TurnClock from "@/components/TurnClock";
import AuctionModal from "@/components/modals/AuctionModal";
import CardModal from "@/components/modals/CardModal";
import GameOverModal from "@/components/modals/GameOverModal";
import PlayerDetailModal from "@/components/modals/PlayerDetailModal";
import PropertyModal from "@/components/modals/PropertyModal";
import TileInfoModal from "@/components/modals/TileInfoModal";
import TradeModal, { type CounterDraft } from "@/components/modals/TradeModal";
import TradeOfferModal from "@/components/modals/TradeOfferModal";
import type { GameAction, GameState, PendingTrade } from "@/lib/types";
import { useTokenAnimation } from "@/lib/useTokenAnimation";
import { useTradeInbox } from "@/lib/useTradeInbox";
import type { WireState } from "@/lib/wire";

const TURN_SECONDS = 90;
const ACTIVE_PHASES = new Set(["roll", "jail", "buyDecision", "debt", "card", "manage"]);

export default function RoomGame({
  wire,
  game,
  seatId,
  online,
  onAction,
  onCommand,
  error,
}: {
  wire: WireState;
  game: GameState;
  seatId: string;
  online: string[];
  onAction: (action: GameAction) => void;
  onCommand: (message: Record<string, unknown> & { t: string }) => void;
  error: string | null;
}) {
  const { positions, animating } = useTokenAnimation(game);
  const [manageOpen, setManageOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [counterDraft, setCounterDraft] = useState<CounterDraft | null>(null);

  const paused = wire.paused;
  const isHost = wire.hostSeat === seatId;
  const { incoming, outgoing, activeTrade, open: reviewTrade, dismiss } = useTradeInbox(
    game,
    seatId,
  );
  const current = game.players[game.currentPlayerIndex];
  const me = game.players.find((p) => p.id === seatId);
  const myTurn = current?.id === seatId;

  const togglePause = useCallback(() => {
    onCommand({ t: "pause", paused: !paused });
  }, [onCommand, paused]);

  const clockActive =
    game.settings.turnClock && !!current && !current.isBot && ACTIVE_PHASES.has(game.phase);

  const startCounter = (trade: PendingTrade) => {
    const t = trade.proposal;
    setCounterDraft({
      counterOf: trade.id,
      partnerId: t.proposerId,
      giveCash: t.partnerCash,
      getCash: t.proposerCash,
      giveProps: t.partnerProperties,
      getProps: t.proposerProperties,
      givePardons: t.partnerPardons,
      getPardons: t.proposerPardons,
    });
    setTradeOpen(true);
  };

  const auctionIsMine = game.phase === "auction" && game.auction?.currentBidderId === seatId;
  // A card can put a player who is not on turn into debt; they must still pay.
  const debtorId = game.debt?.debtor;
  const myDebtOffTurn = debtorId === seatId && !myTurn;
  const creditorName = game.debt?.creditorId
    ? (game.players.find((p) => p.id === game.debt!.creditorId)?.name ?? "another player")
    : "the bank";
  const canManage = myTurn || myDebtOffTurn;
  const onlineCount = game.players.filter((p) => online.includes(p.id)).length;

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-black tracking-tight">🎩 Monopoly</h1>
          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-300">
            /{wire.code}
          </span>
          {me && <span className="text-xs text-slate-400">as {me.name}</span>}
          <span className="hidden text-xs text-slate-500 sm:inline">
            {onlineCount}/{game.players.length} online
          </span>
        </div>
        <div className="flex items-center gap-2">
          {game.settings.turnClock && clockActive && (
            <TurnClock
              key={`${game.turnCount}-${game.currentPlayerIndex}`}
              seconds={TURN_SECONDS}
              paused={paused}
            />
          )}
          <div className="hidden items-center gap-2 sm:flex">
            {game.phase !== "gameOver" && (
              <button
                onClick={() => {
                  setCounterDraft(null);
                  setTradeOpen(true);
                }}
                className="rounded-md bg-slate-800 px-3 py-1 text-sm font-semibold text-slate-200 hover:bg-slate-700"
              >
                🔁 Trade
              </button>
            )}
            {isHost && game.phase !== "gameOver" && (
              <button
                onClick={togglePause}
                className={
                  paused
                    ? "rounded-md bg-amber-500 px-3 py-1 text-sm font-bold text-slate-900 hover:bg-amber-400"
                    : "rounded-md bg-slate-800 px-3 py-1 text-sm font-semibold text-slate-200 hover:bg-slate-700"
                }
              >
                {paused ? "▶ Resume" : "⏸ Pause"}
              </button>
            )}
          </div>
        </div>
        <Link
          href="/"
          className="rounded-md bg-slate-800 px-3 py-1 text-sm font-semibold text-slate-200 hover:bg-slate-700"
        >
          Leave
        </Link>
      </header>

      {error && (
        <div className="bg-rose-500/15 px-4 py-1 text-center text-xs text-rose-200">{error}</div>
      )}

      <main className="flex flex-1 flex-col gap-2 p-1.5 sm:gap-4 sm:p-4 lg:flex-row">
        <div className="relative mx-auto w-full max-w-full lg:max-w-[min(100%,calc(100vh-120px))]">
          <Board
            game={game}
            positions={positions}
            onSelectTile={setSelectedTile}
            center={
              <CenterConsole
                game={game}
                dispatch={onAction}
                busy={animating}
                paused={paused}
                canControl={myTurn}
                onTogglePause={isHost ? togglePause : undefined}
                onOpenManage={() => setManageOpen(true)}
                onOpenTrade={() => {
                  setCounterDraft(null);
                  setTradeOpen(true);
                }}
              />
            }
          />
          {paused && (
            <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center rounded-xl bg-slate-950/60">
              <div className="rounded-xl border border-amber-400/50 bg-slate-900/95 px-6 py-4 text-center shadow-2xl">
                <div className="text-2xl font-black text-amber-300">⏸ Paused</div>
                <div className="mt-1 text-xs text-slate-400">
                  {isHost ? "Press Resume to continue." : "Waiting for the host to resume."}
                </div>
              </div>
            </div>
          )}
        </div>
        <aside className="flex w-full shrink-0 flex-col gap-2 lg:w-80 lg:gap-4">
          <TradeInbox
            game={game}
            incoming={incoming}
            outgoing={outgoing}
            onReview={reviewTrade}
            onAccept={(t) =>
              onAction({
                type: "RESPOND_TRADE",
                playerId: t.awaiting,
                tradeId: t.id,
                accept: true,
              })
            }
            onReject={(t) =>
              onAction({
                type: "RESPOND_TRADE",
                playerId: t.awaiting,
                tradeId: t.id,
                accept: false,
              })
            }
            onNegotiate={startCounter}
          />
          <PlayerSidebar game={game} onSelectPlayer={setSelectedPlayer} />
        </aside>
      </main>

      {game.phase === "auction" && auctionIsMine && (
        <AuctionModal game={game} dispatch={onAction} humanId={seatId} />
      )}
      {game.phase === "card" && game.drawnCard && (
        <CardModal game={game} dispatch={onAction} />
      )}
      {manageOpen && canManage && (
        <PropertyModal
          game={game}
          dispatch={onAction}
          playerId={seatId}
          onClose={() => setManageOpen(false)}
        />
      )}
      {tradeOpen && (
        <TradeModal
          game={game}
          dispatch={onAction}
          actorId={seatId}
          initial={counterDraft}
          onClose={() => {
            setTradeOpen(false);
            setCounterDraft(null);
          }}
        />
      )}
      {activeTrade && !counterDraft && !tradeOpen && (
        <TradeOfferModal
          game={game}
          trade={activeTrade}
          dispatch={onAction}
          onCounter={() => startCounter(activeTrade)}
          onDismiss={dismiss}
        />
      )}
      {myDebtOffTurn && game.debt && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-rose-500/40 bg-slate-900/95 px-4 py-2">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-2 text-sm">
            <span className="font-semibold text-rose-200">
              You owe ${game.debt.owed.toLocaleString()} to {creditorName}. Sell buildings,
              mortgage, or declare bankruptcy.
            </span>
            <button
              onClick={() => onAction({ type: "PAY_DEBT" })}
              disabled={!!me && me.cash < game.debt.owed}
              className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-white hover:bg-emerald-400 disabled:opacity-40"
            >
              Pay Debt
            </button>
            <button
              onClick={() => setManageOpen(true)}
              className="rounded-lg bg-slate-700 px-3 py-1 font-semibold text-slate-100 hover:bg-slate-600"
            >
              Manage
            </button>
            <button
              onClick={() => onAction({ type: "DECLARE_BANKRUPTCY" })}
              className="rounded-lg bg-rose-500 px-3 py-1 font-bold text-white hover:bg-rose-400"
            >
              Declare Bankruptcy
            </button>
          </div>
        </div>
      )}

      {selectedTile != null && (
        <TileInfoModal
          game={game}
          tileIndex={selectedTile}
          onClose={() => setSelectedTile(null)}
        />
      )}
      {selectedPlayer && (
        <PlayerDetailModal
          game={game}
          playerId={selectedPlayer}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
      {game.phase === "gameOver" && (
        <GameOverModal
          game={game}
          onPlayAgain={() => {
            if (isHost) onCommand({ t: "reset" });
          }}
        />
      )}
    </div>
  );
}
