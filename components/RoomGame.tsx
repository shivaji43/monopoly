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
import type { RoomRequest, RoomSnapshot } from "@/lib/rooms";
import type { GameAction, PendingTrade } from "@/lib/types";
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

export default function RoomGame({
  snapshot,
  meId,
  onSend,
  error,
}: {
  snapshot: RoomSnapshot;
  meId: string;
  onSend: (request: RoomRequest) => void;
  error: string | null;
}) {
  const game = snapshot.game!;
  const { positions, animating } = useTokenAnimation(game);
  const [clockEpoch, setClockEpoch] = useState(0);
  const [manageOpen, setManageOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [counterDraft, setCounterDraft] = useState<CounterDraft | null>(null);

  const paused = snapshot.paused;
  const { incoming, outgoing, activeTrade, open: reviewTrade, dismiss } =
    useTradeInbox(game, meId);
  const current = game.players[game.currentPlayerIndex];
  const me = game.players.find((p) => p.id === meId);
  const myTurn = current?.id === meId;
  const isHost = snapshot.hostId === meId;
  const dispatch = useCallback(
    (action: GameAction) => onSend({ kind: "game", action }),
    [onSend],
  );

  const togglePause = useCallback(() => {
    setClockEpoch((e) => e + 1);
    onSend({ kind: "pause", paused: !paused });
  }, [onSend, paused]);

  const clockActive =
    game.settings.turnClock &&
    !!current &&
    !current.isBot &&
    ACTIVE_PHASES.has(game.phase);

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

  const auctionIsMine =
    game.phase === "auction" && game.auction?.currentBidderId === meId;

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-black tracking-tight">🎩 Monopoly</h1>
          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-300">
            /{snapshot.code}
          </span>
          {me && <span className="text-xs text-slate-400">as {me.name}</span>}
        </div>
        <div className="flex items-center gap-2">
          {game.settings.turnClock && clockActive && (
            <TurnClock
              key={`${game.turnCount}-${game.currentPlayerIndex}-${clockEpoch}`}
              seconds={TURN_SECONDS}
              paused={paused}
              onExpire={() =>
                onSend({
                  kind: "game",
                  action: {
                    type: "FORCE_END_TURN",
                    turnToken: `${game.turnCount}-${game.currentPlayerIndex}`,
                  },
                })
              }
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
        <div className="bg-rose-500/15 px-4 py-1 text-center text-xs text-rose-200">
          {error}
        </div>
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
                dispatch={dispatch}
                busy={animating}
                paused={paused}
                canControl={myTurn}
                onTogglePause={togglePause}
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
                  Press Resume to continue.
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

      {game.phase === "auction" && auctionIsMine && (
        <AuctionModal game={game} dispatch={dispatch} humanId={meId} />
      )}
      {game.phase === "card" && game.drawnCard && (
        <CardModal game={game} dispatch={dispatch} />
      )}
      {manageOpen && myTurn && (
        <PropertyModal
          game={game}
          dispatch={dispatch}
          playerId={meId}
          onClose={() => setManageOpen(false)}
        />
      )}
      {tradeOpen && (
        <TradeModal
          game={game}
          dispatch={dispatch}
          actorId={meId}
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
        <GameOverModal
          game={game}
          onPlayAgain={() => {
            if (isHost) onSend({ kind: "lobby" });
          }}
        />
      )}
    </div>
  );
}
