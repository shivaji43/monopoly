"use client";

import { useEffect, useState } from "react";

export default function TurnClock({
  seconds,
  paused,
  onExpire,
}: {
  seconds: number;
  paused: boolean;
  /** Omitted online: the server's alarm ends the turn, not the browser. */
  onExpire?: () => void;
}) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setLeft((current) => {
        if (current <= 1) {
          window.clearInterval(id);
          if (onExpire) window.setTimeout(onExpire, 0);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, onExpire]);

  const mins = Math.floor(left / 60);
  const secs = left % 60;
  const low = left <= 30;

  return (
    <span
      className={
        low
          ? "rounded bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-300"
          : "rounded bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-300"
      }
      title="Time left this turn"
    >
      ⏱ {mins}:{String(secs).padStart(2, "0")}
    </span>
  );
}
