import type { TileData } from "./types";
import type { PendingTrade } from "./types";
import { fmt } from "./utils";

function items(
  tiles: TileData[],
  cash: number,
  properties: number[],
  pardons: number,
): string[] {
  const list: string[] = [];
  if (cash > 0) list.push(fmt(cash));
  for (const idx of properties) {
    const tile = tiles[idx];
    list.push(`${tile.flag ?? ""} ${tile.name}`.trim());
  }
  if (pardons > 0) list.push(`🃏 ×${pardons}`);
  return list;
}

/** What the player the offer is waiting on receives and gives away. */
export function offerSides(tiles: TileData[], trade: PendingTrade): {
  receive: string[];
  give: string[];
} {
  const { proposal } = trade;
  return {
    receive: items(
      tiles,
      proposal.proposerCash,
      proposal.proposerProperties,
      proposal.proposerPardons,
    ),
    give: items(
      tiles,
      proposal.partnerCash,
      proposal.partnerProperties,
      proposal.partnerPardons,
    ),
  };
}
