"use client";

import { useCallback, useMemo, useState } from "react";
import type { GameState, PendingTrade } from "./types";

/**
 * Tracks the offers this player has to answer, which of them they closed with
 * the ✕ (still answerable from the list) and the one being reviewed.
 */
export function useTradeInbox(game: GameState | null, meId: string | null) {
  const [reviewId, setReviewId] = useState<number | null>(null);
  const [closedIds, setClosedIds] = useState<number[]>([]);

  const incoming = useMemo(
    () =>
      game && meId ? game.pendingTrades.filter((t) => t.awaiting === meId) : [],
    [game, meId],
  );
  const outgoing = useMemo(
    () =>
      game && meId
        ? game.pendingTrades.filter(
            (t) => t.proposal.proposerId === meId && t.awaiting !== meId,
          )
        : [],
    [game, meId],
  );

  const reviewing = incoming.find((t) => t.id === reviewId) ?? null;
  const unread = incoming.find((t) => !closedIds.includes(t.id)) ?? null;
  const activeTrade = reviewing ?? unread;

  const open = useCallback((trade: PendingTrade) => {
    setReviewId(trade.id);
    setClosedIds((ids) => ids.filter((id) => id !== trade.id));
  }, []);

  const dismiss = useCallback(() => {
    if (activeTrade) {
      setClosedIds((ids) => (ids.includes(activeTrade.id) ? ids : [...ids, activeTrade.id]));
    }
    setReviewId(null);
  }, [activeTrade]);

  return { incoming, outgoing, activeTrade, open, dismiss };
}
