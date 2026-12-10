"use client";

import { useCallback, useState } from "react";
import { createInitialState, gameReducer } from "./engine";
import type { GameAction, GameState, PlayerState, RoomSettings } from "./types";

export type Screen = "lobby" | "game";

export function useGame() {
  const [screen, setScreen] = useState<Screen>("lobby");
  const [game, setGame] = useState<GameState | null>(null);

  const dispatch = useCallback((action: GameAction) => {
    setGame((prev) => (prev ? gameReducer(prev, action) : prev));
  }, []);

  const startGame = useCallback(
    (players: PlayerState[], settings: RoomSettings) => {
      setGame(createInitialState(players, settings));
      setScreen("game");
    },
    [],
  );

  const reset = useCallback(() => {
    setGame(null);
    setScreen("lobby");
  }, []);

  return { screen, game, dispatch, startGame, reset };
}
