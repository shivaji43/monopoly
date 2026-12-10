"use client";

import type { PlayerState, TileData } from "@/lib/types";
import { cn } from "@/lib/utils";

export type Edge = "top" | "right" | "bottom" | "left";

interface TileProps {
  tile: TileData;
  edges: Edge[];
  owner: PlayerState | null;
  buildings: number;
  mortgaged: boolean;
}

const cornerIcons: Record<string, string> = {
  start: "🚗",
  jail: "🚓",
  vacation: "🏖️",
  gotoJail: "⛓️",
};

/** Split a multi-word name so two-word names stack on two lines. */
function splitName(name: string): string[] {
  const words = name.split(" ").filter(Boolean);
  if (words.length <= 2) return words;
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

function nameFontSize(lines: string[]): number {
  const longest = Math.max(...lines.map((l) => l.length), 1);
  if (longest <= 6) return 10;
  if (longest <= 8) return 9;
  return 8;
}

export default function Tile({
  tile,
  edges,
  owner,
  buildings,
  mortgaged,
}: TileProps) {
  const isCorner = edges.length > 1;
  const isProperty =
    tile.type === "city" || tile.type === "airport" || tile.type === "company";
  const accent = owner ? owner.color : (tile.color ?? "#334155");

  const edgeStyle: React.CSSProperties = {};
  for (const edge of edges) {
    const side = edge.charAt(0).toUpperCase() + edge.slice(1);
    const colorKey = `border${side}Color` as keyof React.CSSProperties;
    const widthKey = `border${side}Width` as keyof React.CSSProperties;
    edgeStyle[colorKey] = accent as never;
    edgeStyle[widthKey] = (owner ? 5 : 3) as never;
  }

  const lines = splitName(tile.name);
  const fontSize = nameFontSize(lines);

  const label = (size: number) => (
    <span
      className="w-full px-0.5 text-center font-bold uppercase leading-[1.05] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]"
      style={{ fontSize: size }}
    >
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </span>
  );

  return (
    <div
      className={cn(
        "relative flex h-full w-full select-none flex-col overflow-hidden rounded-[4px] border border-slate-700/60 bg-slate-800",
        mortgaged && "opacity-45",
      )}
      style={{
        ...edgeStyle,
        backgroundColor: owner ? owner.color : undefined,
      }}
      title={tile.name}
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5">
        {isCorner ? (
          <>
            <span className="text-base leading-none">
              {cornerIcons[tile.type] ?? "★"}
            </span>
            {label(7.5)}
          </>
        ) : tile.type === "treasure" || tile.type === "surprise" ? (
          <>
            <span className="text-[13px] leading-none">
              {tile.type === "treasure" ? "🎁" : "❓"}
            </span>
            {label(fontSize)}
          </>
        ) : tile.type === "tax" ? (
          <>
            <span className="text-[12px] leading-none">
              {tile.taxKind === "income" ? "💸" : "💎"}
            </span>
            {label(fontSize)}
          </>
        ) : (
          <>
            <div className="flex items-center gap-0.5 leading-none">
              {tile.flag && <span className="text-[8px] leading-none">{tile.flag}</span>}
              {tile.type === "airport" && (
                <span className="text-[8px] leading-none">✈️</span>
              )}
              {tile.type === "company" && (
                <span className="text-[8px] leading-none">⚡</span>
              )}
            </div>
            {label(fontSize)}
            {tile.price != null && (
              <span className="text-[8px] font-semibold leading-none text-emerald-300">
                ${tile.price}
              </span>
            )}
          </>
        )}
      </div>

      {/* buildings sit on the owner-coloured strip at the bottom */}
      {isProperty && tile.type === "city" && (
        <div
          className="flex h-[9px] w-full shrink-0 items-center justify-center gap-px"
          style={{ background: owner ? owner.color : "transparent" }}
        >
          {buildings === 5 ? (
            <span className="text-[7px] leading-none">🏨</span>
          ) : buildings > 0 ? (
            Array.from({ length: buildings }).map((_, i) => (
              <span key={i} className="text-[7px] leading-none">
                🏠
              </span>
            ))
          ) : null}
        </div>
      )}
    </div>
  );
}
