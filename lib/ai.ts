import { BOARD_TILES } from "./board";
import { countryCityIndices, ownerOf, ownsFullSet } from "./engine";
import type { GameAction, GameState, PendingTrade, PlayerState } from "./types";

function randomDice(): [number, number] {
  return [
    1 + Math.floor(Math.random() * 6),
    1 + Math.floor(Math.random() * 6),
  ];
}

function nextBuild(s: GameState, p: PlayerState): GameAction | null {
  const candidates: { idx: number; level: number; price: number }[] = [];
  for (const idx of p.properties) {
    const tile = BOARD_TILES[idx];
    if (tile.type !== "city") continue;
    if (p.mortgaged.includes(idx)) continue;
    if (!ownsFullSet(s, p.id, tile.country!)) continue;
    const b = p.buildings[idx] ?? 0;
    if (b >= 5) continue;
    if (s.settings.evenBuild) {
      const levels = countryCityIndices(tile.country!).map((i) => p.buildings[i] ?? 0);
      if (b !== Math.min(...levels)) continue;
    }
    if (p.cash - (tile.buildCost ?? 0) < 150) continue; // keep a buffer
    candidates.push({ idx, level: b, price: tile.price ?? 0 });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.level - b.level || b.price - a.price);
  return { type: "BUILD", tileIndex: candidates[0].idx };
}

function nextSell(s: GameState, p: PlayerState): GameAction | null {
  const candidates: { idx: number; level: number; price: number }[] = [];
  for (const idx of p.properties) {
    const tile = BOARD_TILES[idx];
    if (tile.type !== "city") continue;
    const b = p.buildings[idx] ?? 0;
    if (b <= 0) continue;
    if (s.settings.evenBuild) {
      const levels = countryCityIndices(tile.country!).map((i) => p.buildings[i] ?? 0);
      if (b !== Math.max(...levels)) continue;
    }
    candidates.push({ idx, level: b, price: tile.price ?? 0 });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.level - a.level || b.price - a.price);
  return { type: "SELL_BUILDING", tileIndex: candidates[0].idx };
}

function nextMortgage(s: GameState, p: PlayerState): GameAction | null {
  if (!s.settings.mortgage) return null;
  const candidates = p.properties.filter(
    (i) => !p.mortgaged.includes(i) && (p.buildings[i] ?? 0) === 0,
  );
  candidates.sort(
    (a, b) => (BOARD_TILES[b].mortgageValue ?? 0) - (BOARD_TILES[a].mortgageValue ?? 0),
  );
  return candidates.length
    ? { type: "MORTGAGE", tileIndex: candidates[0] }
    : null;
}

function nextSellProperty(
  s: GameState,
  p: PlayerState,
): GameAction | null {
  const owed = s.debt?.owed ?? 0;
  const candidates = p.properties.filter(
    (i) => !p.mortgaged.includes(i) && (p.buildings[i] ?? 0) === 0,
  );
  candidates.sort((a, b) => (BOARD_TILES[a].price ?? 0) - (BOARD_TILES[b].price ?? 0));
  const affordable = candidates.find(
    (i) => Math.floor((BOARD_TILES[i].price ?? 0) / 2) <= owed,
  );
  const pick = affordable ?? candidates[0];
  return pick != null ? { type: "SELL_PROPERTY", tileIndex: pick } : null;
}

function resolveDebt(s: GameState, p: PlayerState): GameAction {
  if (p.cash >= (s.debt?.owed ?? 0)) return { type: "PAY_DEBT" };
  const sell = nextSell(s, p);
  if (sell) return sell;
  const mortgage = nextMortgage(s, p);
  if (mortgage) return mortgage;
  const sellProperty = nextSellProperty(s, p);
  if (sellProperty) return sellProperty;
  return { type: "DECLARE_BANKRUPTCY" };
}

function estimateValue(s: GameState, p: PlayerState, tileIndex: number): number {
  const tile = BOARD_TILES[tileIndex];
  if (tile.type === "city") {
    let v = (tile.price ?? 0) * 1.6;
    if (tile.country) {
      const others = countryCityIndices(tile.country).filter((i) => i !== tileIndex);
      const ownedOthers = others.filter((i) => ownerOf(s, i)?.id === p.id).length;
      v += ownedOthers * (tile.price ?? 0) * 0.5;
    }
    return Math.round(v);
  }
  if (tile.type === "airport") return 250;
  if (tile.type === "company") return 200;
  return 150;
}

function auctionDecision(s: GameState, p: PlayerState): GameAction {
  const a = s.auction!;
  if (a.highestBidderId === p.id) return { type: "PASS_AUCTION", playerId: p.id };
  const maxBid = Math.min(p.cash, estimateValue(s, p, a.tileIndex));
  const increment =
    a.highestBid === 0 ? 2 : Math.max(5, Math.round(a.highestBid * 0.2));
  const next = a.highestBid + increment;
  if (next <= maxBid && next > a.highestBid) {
    return { type: "BID", playerId: p.id, amount: next };
  }
  return { type: "PASS_AUCTION", playerId: p.id };
}

function botStep(s: GameState): GameAction | null {
  const p = s.players[s.currentPlayerIndex];
  if (!p || !p.isBot || p.bankrupt) return null;
  switch (s.phase) {
    case "roll":
      return { type: "ROLL_DICE", dice: randomDice() };
    case "manage": {
      const build = nextBuild(s, p);
      if (build) return build;
      return { type: "END_TURN" };
    }
    case "jail":
      if (p.pardons > 0) return { type: "USE_PARDON" };
      if (p.cash >= 50 && p.cash > 300) return { type: "PAY_JAIL_FINE" };
      return { type: "ROLL_DICE", dice: randomDice() };
    case "buyDecision": {
      const idx = s.pendingTileIndex!;
      const price = BOARD_TILES[idx].price ?? 0;
      if (p.cash >= price && p.cash - price >= 50) {
        return { type: "BUY_PROPERTY" };
      }
      return { type: "DECLINE_BUY" };
    }
    case "debt":
      return resolveDebt(s, p);
    case "card":
      return { type: "DISMISS_CARD" };
    default:
      return null;
  }
}

/** Returns the action the next bot should take, or null if a human must act. */
export function nextBotAction(s: GameState): GameAction | null {
  if (s.phase === "gameOver") return null;
  if (s.phase === "auction") {
    const a = s.auction;
    if (!a) return null;
    const bidder = s.players.find((x) => x.id === a.currentBidderId);
    if (!bidder || !bidder.isBot) return null;
    return auctionDecision(s, bidder);
  }
  return botStep(s);
}

// ---------------------------------------------------------------------------
// Trades
// ---------------------------------------------------------------------------

function sideValue(props: number[], cash: number, pardons: number): number {
  return (
    cash +
    pardons * 50 +
    props.reduce((sum, idx) => sum + (BOARD_TILES[idx].price ?? 0), 0)
  );
}

/** A bot accepts when it receives at least as much value as it gives away. */
export function botAcceptsTrade(s: GameState, trade: PendingTrade): boolean {
  const proposal = trade.proposal;
  const received = sideValue(
    proposal.proposerProperties,
    proposal.proposerCash,
    proposal.proposerPardons,
  );
  const given = sideValue(
    proposal.partnerProperties,
    proposal.partnerCash,
    proposal.partnerPardons,
  );
  return received >= given;
}

/** Answers (accept/reject) an offer that is waiting on a bot, if any. */
export function pendingBotTradeAction(s: GameState): GameAction | null {
  if (s.phase === "gameOver") return null;
  for (const trade of s.pendingTrades) {
    const awaiting = s.players.find((p) => p.id === trade.awaiting);
    if (!awaiting?.isBot) continue;
    return {
      type: "RESPOND_TRADE",
      playerId: trade.awaiting,
      tradeId: trade.id,
      accept: botAcceptsTrade(s, trade),
    };
  }
  return null;
}
