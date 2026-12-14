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

function nameFontSize(lines: string[], compact = false): number {
  const longest = Math.max(...lines.map((l) => l.length), 1);
  if (compact) {
    // phone tiles are ~32px wide, so every glyph counts
    if (longest <= 4) return 9.5;
    if (longest <= 5) return 9;
    if (longest <= 6) return 8;
    return 7.5;
  }
  if (longest <= 5) return 10;
  if (longest <= 7) return 8.5;
  if (longest <= 9) return 7.5;
  return 7;
}

const CORNER_LABEL: Record<string, string> = {
  start: "Start",
  jail: "Passing By",
  vacation: "Vacation",
  gotoJail: "Go To Prison",
};

/** Short labels used on phone-sized tiles, where full names get clipped. */
const MOBILE_NAME: Record<string, string> = {
  Salvador: "Salv.",
  Jerusalem: "Jeru.",
  Frankfurt: "Frankf",
  Shenzhen: "Shenzh",
  Shanghai: "Shang.",
  Toulouse: "Toul.",
  Liverpool: "Liverp",
  Manchester: "Manch.",
  "San Francisco": "San Fran",
  "TLV Airport": "TLV",
  "MUC Airport": "MUC",
  "JFK Airport": "JFK",
  "CDG Airport": "CDG",
  "Electric Company": "Power Co",
  "Water Company": "Water Co",
  "Passing By": "Pass By",
  Vacation: "Vacay",
  "Quebec City": "Quebec",
  Bucharest: "Buchar.",
  Birmingham: "Birming",
  Cambridge: "Cambr.",
  Yokohama: "Yokoh.",
  Montreal: "Montr.",
  Vancouver: "Vanc.",
  Wallburg: "Wallb.",
  Cologne: "Cologn",
  Hamburg: "Hamb.",
  Istanbul: "Istanb.",
  "Los Angeles": "LA",
  "New Delhi": "NewDel",
};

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

  const desktopName = isCorner
    ? (CORNER_LABEL[tile.type] ?? tile.name)
    : tile.name;
  const mobileName = MOBILE_NAME[desktopName] ?? desktopName;
  const lines = splitName(desktopName);
  const mobileLines = splitName(mobileName);
  const fontSize = nameFontSize(lines);
  const mobileSize = nameFontSize(mobileLines, true);

  const label = (size: number, text: string[], visibility: string) => (
    <span
      className={cn(
        "w-full text-center font-semibold leading-[1.02] tracking-tight text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.7)]",
        visibility,
      )}
      style={{ fontSize: size }}
    >
      {text.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </span>
  );

  /** Full name above the phone breakpoint, abbreviated name below it. */
  const nameLabel = () => (
    <>
      {label(mobileSize, mobileLines, "sm:hidden")}
      {label(fontSize, lines, "hidden sm:block")}
    </>
  );

  const hasBottomStrip = isProperty && tile.type === "city" && buildings > 0;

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
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col items-center justify-center gap-px px-px sm:gap-0.5 sm:px-0.5",
          hasBottomStrip ? "pb-[7px] sm:pb-0" : "sm:pb-0",
        )}
      >
        {isCorner ? (
          <>
            <span className="text-[11px] leading-none sm:text-base">
              {cornerIcons[tile.type] ?? "★"}
            </span>
            {nameLabel()}
          </>
        ) : tile.type === "treasure" || tile.type === "surprise" ? (
          <>
            <span className="text-[15px] leading-none sm:text-[13px]">
              {tile.type === "treasure" ? "🎁" : "❓"}
            </span>
            <span className="hidden sm:block">{nameLabel()}</span>
          </>
        ) : tile.type === "tax" ? (
          <>
            <span className="text-[10px] leading-none sm:text-[12px]">
              {tile.taxKind === "income" ? "💸" : tile.taxKind === "refund" ? "💰" : "💎"}
            </span>
            {nameLabel()}
          </>
        ) : (
          <>
            <div className="absolute left-0.5 top-0.5 flex items-center gap-0.5 leading-none sm:static sm:left-auto sm:top-auto">
              {tile.flag && (
                <span className="text-[8px] leading-none">
                  {tile.flag}
                </span>
              )}
              {tile.type === "airport" && (
                <span className="text-[8px] leading-none">✈️</span>
              )}
              {tile.type === "company" && (
                <span className="text-[8px] leading-none">⚡</span>
              )}
            </div>
            {nameLabel()}
            {tile.price != null && (
              <span className="text-[7px] font-semibold leading-none text-emerald-300 sm:text-[8px]">
                ${tile.price}
              </span>
            )}
          </>
        )}
      </div>

      {/* buildings sit on the owner-coloured strip at the bottom */}
      {isProperty && tile.type === "city" && (
        <div
          className={cn(
            "flex h-[6px] w-full shrink-0 items-center justify-center gap-px sm:h-[9px]",
            buildings > 0
              ? "absolute inset-x-0 bottom-0 sm:static"
              : "absolute inset-x-0 bottom-0 opacity-0 sm:static sm:opacity-100",
          )}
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
