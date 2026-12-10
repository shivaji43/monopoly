"use client";

import { useEffect } from "react";
import { nextBotAction } from "./ai";
import type { GameAction, GameState } from "./types";

const BOT_DELAY_MS = 700;

/** Schedules the next bot action; blocked while paused or animating. */
export function useBotLoop(
  game: GameState | null,
  dispatch: (a: GameAction) => void,
  blocked: boolean,
) {
  useEffect(() => {
    if (!game || game.phase === "gameOver" || blocked) return;
    const action = nextBotAction(game);
    if (!action) return;
    const t = window.setTimeout(() => dispatch(action), BOT_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [game, dispatch, blocked]);
}
