"use client";

import { useEffect, useRef, useState } from "react";
import type { GameState } from "./types";

const STEP_MS = 130;
const MAX_WALK_STEPS = 12;

export function useTokenAnimation(game: GameState | null) {
  const [anim, setAnim] = useState<{ seq: number; tile: number } | null>(null);
  const startedSeq = useRef(-1);

  useEffect(() => {
    const mv = game?.lastMove;
    if (!mv || startedSeq.current === mv.seq) return;
    startedSeq.current = mv.seq;
    const seq = mv.seq;

    // Jumps that are not a short walk resolve instantly.
    if (mv.steps <= 0 || mv.steps > MAX_WALK_STEPS) {
      window.setTimeout(() => setAnim({ seq, tile: mv.to }), 0);
      return;
    }

    let step = 0;
    const tick = () => {
      if (startedSeq.current !== seq) return;
      step += 1;
      const tile = mv.forward
        ? (mv.from + step) % 40
        : (mv.from - step + 40) % 40;
      setAnim({ seq, tile });
      if (step < mv.steps) window.setTimeout(tick, STEP_MS);
    };
    window.setTimeout(tick, STEP_MS);
  }, [game]);

  const mv = game?.lastMove ?? null;
  const displayed =
    mv && anim && anim.seq === mv.seq ? anim.tile : (mv?.from ?? null);
  const animating = !!mv && (anim?.seq !== mv.seq || anim.tile !== mv.to);

  const positions: Record<string, number> = {};
  if (game) {
    for (const p of game.players) positions[p.id] = p.position;
  }
  if (mv && displayed != null) positions[mv.playerId] = displayed;

  return { positions, animating };
}
