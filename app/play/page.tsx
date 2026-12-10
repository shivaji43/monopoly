"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Board from "@/components/Board";
import CenterConsole from "@/components/CenterConsole";
import Lobby from "@/components/Lobby";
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
import type { PendingTrade } from "@/lib/types";
import { useBotLoop } from "@/lib/useBotLoop";
import { useGame } from "@/lib/useGame";
import { useTokenAnimation } from "@/lib/useTokenAnimation";
import { useTradeInbox } from "@/lib/useTradeInbox";

const TURN_SECONDS = 180;
const ACTIVE_PHASES = new Set([
  "roll",
  "jail",
  "buyDecision",
  "debt",
  "card",
  "manage",
]);

export default function LocalPlayPage() {
  const { screen, game, dispatch, startGame, reset } = useGame();
  const { positions, animating } = useTokenAnimation(game);
  const [paused, setPaused] = useState(false);
  const [clockEpoch, setClockEpoch] = useState(0);
  const [manageOpen, setManageOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [counterDraft, setCounterDraft] = useState<CounterDraft | null>(null);

  const humanId = game
    ? (game.players.find((p) => !p.isBot && !p.bankrupt)?.id ?? null)
    : null;
  const { incoming, outgoing, activeTrade, open: reviewTrade, dismiss } =
    useTradeInbox(game, humanId);

  useBotLoop(game, dispatch, paused || animating || tradeOpen || !!counterDraft);

  const handleTimeout = useCallback(() => {
    dispatch({
      type: "FORCE_END_TURN",
      turnToken: `${game?.turnCount}-${game?.currentPlayerIndex}`,
    });
  }, [dispatch, game?.turnCount, game?.currentPlayerIndex]);

  const togglePause = useCallback(() => {
    if (paused) setClockEpoch((e) => e + 1);
    setPaused(!paused);
  }, [paused]);

  const handleNewGame = useCallback(() => {
    setPaused(false);
    setManageOpen(false);
    setTradeOpen(false);
    setSelectedTile(null);
    setSelectedPlayer(null);
    setCounterDraft(null);
    reset();
  }, [reset]);

  if (screen === "lobby" || !game) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-950 p-4">
        <Lobby onStart={startGame} />
        <Link href="/" className="text-xs text-slate-400 underline hover:text-slate-200">
          ← Online rooms
        </Link>
      </div>
    );
  }

  const current = game.players[game.currentPlayerIndex];
  const currentHumanId = !current.isBot ? current.id : null;
  const clockActive =
    game.settings.turnClock && !!currentHumanId && ACTIVE_PHASES.has(game.phase);
  const clockPaused = paused;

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

  let auctionHumanId: string | null = null;
  if (game.phase === "auction" && game.auction) {
    const bidder = game.players.find((x) => x.id === game.auction!.currentBidderId);
    auctionHumanId = bidder && !bidder.isBot ? bidder.id : null;
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
        <h1 className="text-lg font-black tracking-tight">🎩 Monopoly</h1>
        <div className="flex items-center gap-3">
          {game.settings.turnClock && clockActive && (
            <TurnClock
              key={`${game.turnCount}-${game.currentPlayerIndex}-${clockEpoch}`}
              seconds={TURN_SECONDS}
              paused={clockPaused}
              onExpire={handleTimeout}
            />
          )}
          {humanId && game.phase !== "gameOver" && (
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
          <button
            onClick={handleNewGame}
            className="rounded-md bg-slate-800 px-3 py-1 text-sm font-semibold text-slate-200 hover:bg-slate-700"
          >
            New Game
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-2 p-1.5 sm:gap-4 sm:p-4 lg:flex-row">
        <div className="relative mx-auto w-full max-w-full lg:max-w-[min(100%,calc(100vh-120px))]">
          <Board
            game={game}
            positions={positions}
            onSelectTile={setSelectedTile}
            center={
              <CenterConsole
                game={game}
                dispatch={dispatch}
                busy={animating}
                paused={paused}
                canControl={!current.isBot}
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
                  {game.settings.turnClock && clockActive
                    ? "Timer stopped — press Resume to continue."
                    : "Press Resume to continue."}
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
              dispatch({
                type: "RESPOND_TRADE",
                playerId: t.awaiting,
                tradeId: t.id,
                accept: true,
              })
            }
            onReject={(t) =>
              dispatch({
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

      {game.phase === "auction" && auctionHumanId && (
        <AuctionModal game={game} dispatch={dispatch} humanId={auctionHumanId} />
      )}
      {game.phase === "card" && currentHumanId && game.drawnCard && (
        <CardModal game={game} dispatch={dispatch} />
      )}
      {manageOpen && currentHumanId && (
        <PropertyModal
          game={game}
          dispatch={dispatch}
          playerId={currentHumanId}
          onClose={() => setManageOpen(false)}
        />
      )}
      {tradeOpen && humanId && (
        <TradeModal
          game={game}
          dispatch={dispatch}
          actorId={humanId}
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
          dispatch={dispatch}
          onCounter={() => startCounter(activeTrade)}
          onDismiss={dismiss}
        />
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
        <GameOverModal game={game} onPlayAgain={handleNewGame} />
      )}
    </div>
  );
}
