"use client";

import { cn } from "@/lib/utils";

const PIP_POSITIONS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function Die({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = PIP_POSITIONS[value] ?? [];
  return (
    <div
      className={cn(
        "grid h-12 w-12 grid-cols-3 grid-rows-3 rounded-lg border border-slate-600 bg-white p-1.5 shadow-lg",
        rolling && "animate-dice",
      )}
    >
      {Array.from({ length: 9 }).map((_, i) => (
        <span key={i} className="grid place-items-center">
          {pips.includes(i) && (
            <span className="h-2 w-2 rounded-full bg-slate-900" />
          )}
        </span>
      ))}
    </div>
  );
}

export default function Dice({
  values,
  rolling,
}: {
  values: [number, number];
  rolling: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <Die value={values[0]} rolling={rolling} />
      <Die value={values[1]} rolling={rolling} />
    </div>
  );
}
