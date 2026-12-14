import type {
  GameMap,
  AuctionState,
  CardData,
  DebtState,
  GameAction,
  GamePhase,
  GameState,
  LogEntry,
  RoomSettings,
  TradeProposal,
} from "./types";

/**
 * Wire shapes mirror the Durable Object protocol. They are defined here rather
 * than imported because the backend is a separate repository.
 */

export interface WirePlayer {
  seatId: string;
  name: string;
  avatar: string;
  color: string;
  teamId: number | null;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  pardons: number;
  properties: number[];
  buildings: Record<string, number>;
  mortgaged: number[];
  bankrupt: boolean;
  turnsSkipped: number;
}

export interface WireTrade {
  from: string;
  to: string;
  giveCash: number;
  getCash: number;
  giveSquares: number[];
  getSquares: number[];
  givePardons: number;
  getPardons: number;
}

export interface WirePendingTrade {
  id: number;
  proposal: WireTrade;
  awaiting: string;
  counterOf: number | null;
}

export interface WireAuction {
  square: number;
  highestBid: number;
  highestBidder: string | null;
  participants: string[];
  passed: string[];
  currentBidder: string;
}

export interface WireDebt {
  owed: number;
  creditor: string | null;
  reason: string;
  debtor: string;
  jailExitDice?: [number, number];
}

export interface WireMove {
  seq: number;
  seatId: string;
  from: number;
  to: number;
  steps: number;
  forward: boolean;
}

export interface WireState {
  map: GameMap;
  code: string;
  version: number;
  hostSeat: string | null;
  paused: boolean;
  settings: RoomSettings;
  phase: GamePhase;
  players: WirePlayer[];
  currentPlayerIndex: number;
  dice: [number, number];
  lastDiceSum: number;
  doublesCount: number;
  pendingSquare: number | null;
  auction: WireAuction | null;
  debt: WireDebt | null;
  drawnCard: CardData | null;
  log: LogEntry[];
  vacationPot: number;
  winnerIds: string[] | null;
  turnCount: number;
  hasRolled: boolean;
  lastMove: WireMove | null;
  pendingTrades: WirePendingTrade[];
}

export interface AwaySeat {
  seatId: string;
  deadline: number;
}

export type ServerMessage =
  | { t: "welcome"; pid: string; seatId: string | null; code: string }
  | { t: "state"; state: WireState }
  | { t: "presence"; online: string[]; away: AwaySeat[] }
  | { t: "error"; reason: string };

export type ClientMessage =
  | { t: "join"; name: string }
  | { t: "start" }
  | { t: "settings"; settings: Partial<RoomSettings> }
  | { t: "pause"; paused: boolean }
  | { t: "reset" }
  | Record<string, unknown> & { t: string };

function toLegacyTrade(trade: WireTrade): TradeProposal {
  return {
    proposerId: trade.from,
    partnerId: trade.to,
    proposerCash: trade.giveCash,
    partnerCash: trade.getCash,
    proposerProperties: trade.giveSquares,
    partnerProperties: trade.getSquares,
    proposerPardons: trade.givePardons,
    partnerPardons: trade.getPardons,
  };
}

/**
 * Outgoing trade payload. `from` is deliberately omitted: the server stamps the
 * sender from the socket, and its schema rejects unknown fields.
 */
function toWireTrade(trade: TradeProposal): Omit<WireTrade, "from"> {
  return {
    to: trade.partnerId,
    giveCash: trade.proposerCash,
    getCash: trade.partnerCash,
    giveSquares: trade.proposerProperties,
    getSquares: trade.partnerProperties,
    givePardons: trade.proposerPardons,
    getPardons: trade.partnerPardons,
  };
}

function toLegacyAuction(auction: WireAuction): AuctionState {
  return {
    tileIndex: auction.square,
    highestBid: auction.highestBid,
    highestBidderId: auction.highestBidder,
    participants: auction.participants,
    passed: auction.passed,
    currentBidderId: auction.currentBidder,
  };
}

function toLegacyDebt(debt: WireDebt): DebtState {
  return {
    owed: debt.owed,
    creditorId: debt.creditor,
    reason: debt.reason,
    debtor: debt.debtor,
    jailExitDice: debt.jailExitDice,
  };
}

/**
 * Projects the wire state onto the shape the existing components render.
 * `seatId` becomes the component-facing `id`; hidden deck order is never sent.
 */
export function toGameState(state: WireState): GameState {
  return {
    players: state.players.map((player) => ({
      id: player.seatId,
      name: player.name,
      color: player.color,
      avatar: player.avatar,
      cash: player.cash,
      position: player.position,
      inJail: player.inJail,
      jailTurns: player.jailTurns,
      pardons: player.pardons,
      properties: player.properties,
      buildings: player.buildings as Record<number, number>,
      mortgaged: player.mortgaged,
      bankrupt: player.bankrupt,
      isBot: false,
      turnsSkipped: player.turnsSkipped,
      teamId: player.teamId,
    })),
    settings: state.settings,
    map: state.map,
    currentPlayerIndex: state.currentPlayerIndex,
    dice: state.dice,
    lastDiceSum: state.lastDiceSum,
    doublesCount: state.doublesCount,
    phase: state.phase,
    pendingTileIndex: state.pendingSquare,
    auction: state.auction ? toLegacyAuction(state.auction) : null,
    debt: state.debt ? toLegacyDebt(state.debt) : null,
    drawnCard: state.drawnCard,
    log: state.log,
    treasureTape: [],
    surpriseTape: [],
    treasureIndex: 0,
    surpriseIndex: 0,
    vacationPot: state.vacationPot,
    winnerIds: state.winnerIds,
    turnCount: state.turnCount,
    hasRolled: state.hasRolled,
    lastMove: state.lastMove
      ? { ...state.lastMove, playerId: state.lastMove.seatId }
      : null,
    pendingTrades: state.pendingTrades.map((trade) => ({
      id: trade.id,
      proposal: toLegacyTrade(trade.proposal),
      awaiting: trade.awaiting,
      counterOf: trade.counterOf,
    })),
  };
}

/**
 * Converts a component action into a wire action.
 * Identity is never sent: the socket's `pid` decides who is acting.
 * `FORCE_END_TURN` disappears because the server owns the turn clock.
 */
export function toWireAction(action: GameAction): (Record<string, unknown> & { t: string }) | null {
  switch (action.type) {
    case "ROLL_DICE":
      return { t: "roll" };
    case "PAY_JAIL_FINE":
      return { t: "pay_jail" };
    case "USE_PARDON":
      return { t: "use_pardon" };
    case "BUY_PROPERTY":
      return { t: "buy" };
    case "DECLINE_BUY":
      return { t: "decline_buy" };
    case "BID":
      return { t: "bid", amount: action.amount };
    case "PASS_AUCTION":
      return { t: "pass_auction" };
    case "PAY_DEBT":
      return { t: "pay_debt" };
    case "DECLARE_BANKRUPTCY":
      return { t: "bankrupt" };
    case "END_TURN":
      return { t: "end_turn" };
    case "DISMISS_CARD":
      return { t: "dismiss_card" };
    case "BUILD":
      return { t: "build", square: action.tileIndex };
    case "SELL_BUILDING":
      return { t: "sell_building", square: action.tileIndex };
    case "SELL_PROPERTY":
      return { t: "sell_property", square: action.tileIndex };
    case "MORTGAGE":
      return { t: "mortgage", square: action.tileIndex };
    case "UNMORTGAGE":
      return { t: "unmortgage", square: action.tileIndex };
    case "PROPOSE_TRADE":
      return { t: "propose_trade", trade: toWireTrade(action.trade) };
    case "COUNTER_TRADE":
      return {
        t: "counter_trade",
        trade: toWireTrade(action.trade),
        counterOf: action.counterOf,
      };
    case "RESPOND_TRADE":
      return { t: "respond_trade", tradeId: action.tradeId, accept: action.accept };
    case "FORCE_END_TURN":
      return null;
  }
}
