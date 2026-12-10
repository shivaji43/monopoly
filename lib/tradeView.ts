import { BOARD_TILES } from "./board";
import type { PendingTrade } from "./types";
import { fmt } from "./utils";

function items(cash: number, properties: number[], pardons: number): string[] {
  const list: string[] = [];
  if (cash > 0) list.push(fmt(cash));
  for (const idx of properties) {
    const tile = BOARD_TILES[idx];
    list.push(`${tile.flag ?? ""} ${tile.name}`.trim());
  }
  if (pardons > 0) list.push(`🃏 ×${pardons}`);
  return list;
}

/** What the player the offer is waiting on receives and gives away. */
export function offerSides(trade: PendingTrade): {
  receive: string[];
  give: string[];
} {
  const { proposal } = trade;
  return {
    receive: items(
      proposal.proposerCash,
      proposal.proposerProperties,
      proposal.proposerPardons,
    ),
    give: items(
      proposal.partnerCash,
      proposal.partnerProperties,
      proposal.partnerPardons,
    ),
  };
}
