export type CountryId =
  | "brazil"
  | "israel"
  | "italy"
  | "germany"
  | "china"
  | "france"
  | "uk"
  | "usa";

export type TileType =
  | "start"
  | "city"
  | "airport"
  | "company"
  | "tax"
  | "treasure"
  | "surprise"
  | "jail"
  | "gotoJail"
  | "vacation";

export type TaxKind = "income" | "luxury" | "refund";

export interface CityRent {
  /** Rent with no houses and no full set */
  base: number;
  /** Rent with no houses but owning the full country set */
  fullSet: number;
  /** Rent for 1, 2, 3, 4 houses and a hotel */
  houses: [number, number, number, number, number];
}

export interface TileData {
  index: number; // 0-based position on the board (0 = Start, 39 = New York)
  name: string;
  type: TileType;
  country?: CountryId;
  flag?: string;
  color?: string; // country color stripe
  price?: number;
  buildCost?: number;
  mortgageValue?: number;
  rent?: CityRent;
  taxKind?: TaxKind;
  /** Fixed amount for refund tiles (money paid to the player). */
  amount?: number;
}

/** A selectable board. Comes from the server so every client agrees. */
export interface GameMap {
  id: string;
  name: string;
  description: string;
  side: number;
  jailIndex: number;
  tiles: TileData[];
}

export type CardDeck = "treasure" | "surprise";

export type CardKind =
  | "advanceToStart"
  | "goToJail"
  | "pardon"
  | "collect"
  | "collectFromPlayers"
  | "pay"
  | "payToPlayers"
  | "payPerBuilding"
  | "advanceToTile"
  | "advanceToNext"
  | "goBack";

export interface CardData {
  id: number;
  deck: CardDeck;
  text: string;
  kind: CardKind;
  amount?: number;
  targetTile?: number; // for advanceToTile
  nextOf?: "airport" | "company"; // for advanceToNext
  steps?: number; // for goBack
  perHouse?: number; // for payPerBuilding
  perHotel?: number; // for payPerBuilding
}

export interface PlayerState {
  id: string;
  name: string;
  color: string;
  avatar: string;
  cash: number;
  position: number; // 0..39
  inJail: boolean;
  jailTurns: number; // consecutive failed double attempts
  pardons: number; // get-out-of-jail cards held
  properties: number[]; // tile indices
  buildings: Record<number, number>; // tileIndex -> 0..4 houses, 5 = hotel
  mortgaged: number[]; // tile indices
  bankrupt: boolean;
  isBot: boolean;
  turnsSkipped: number; // vacation skips
  teamId: number | null;
}

export interface RoomSettings {
  mapId: string;
  startingCash: number;
  x2Rent: boolean;
  evenBuild: boolean;
  auction: boolean;
  mortgage: boolean;
  vacationCash: boolean;
  noRentInPrison: boolean;
  teams: boolean;
  turnClock: boolean;
}

export type GamePhase =
  | "lobby"
  | "roll"
  | "jail"
  | "buyDecision"
  | "auction"
  | "debt"
  | "card"
  | "manage"
  | "gameOver";

export interface AuctionState {
  tileIndex: number;
  highestBid: number;
  highestBidderId: string | null;
  participants: string[];
  passed: string[];
  currentBidderId: string;
}

export interface DebtState {
  owed: number;
  creditorId: string | null; // null = bank
  reason: string;
  /** Who must pay; a card can put a player who is not on turn into debt. */
  debtor: string;
  /** Dice to use when exiting jail after forced fine payment */
  jailExitDice?: [number, number];
}

export interface LogEntry {
  id: number;
  text: string;
  tone: "info" | "good" | "bad" | "neutral";
}

/** Movement hint consumed by the UI to animate tokens tile by tile. */
export interface LastMove {
  seq: number;
  playerId: string;
  from: number;
  to: number;
  steps: number;
  forward: boolean;
}

export interface GameState {
  players: PlayerState[];
  settings: RoomSettings;
  map: GameMap;
  currentPlayerIndex: number;
  dice: [number, number];
  lastDiceSum: number;
  doublesCount: number;
  phase: GamePhase;
  pendingTileIndex: number | null;
  auction: AuctionState | null;
  debt: DebtState | null;
  drawnCard: CardData | null;
  log: LogEntry[];
  treasureTape: CardData[];
  surpriseTape: CardData[];
  treasureIndex: number;
  surpriseIndex: number;
  vacationPot: number;
  winnerIds: string[] | null;
  turnCount: number;
  hasRolled: boolean;
  lastMove: LastMove | null;
  /** Open offers, one per pending negotiation. Only `awaiting` may decide. */
  pendingTrades: PendingTrade[];
}

export interface TradeProposal {
  proposerId: string;
  partnerId: string;
  proposerCash: number; // cash proposer gives to partner
  partnerCash: number; // cash partner gives to proposer
  proposerProperties: number[]; // tiles proposer gives
  partnerProperties: number[]; // tiles partner gives
  proposerPardons: number;
  partnerPardons: number;
}

export interface PendingTrade {
  id: number;
  proposal: TradeProposal;
  /** Player who must accept, decline or counter. */
  awaiting: string;
  /** Id of the offer this one counters, if any. */
  counterOf: number | null;
}

export type GameAction =
  | { type: "ROLL_DICE"; dice: [number, number] }
  | { type: "PAY_JAIL_FINE" }
  | { type: "USE_PARDON" }
  | { type: "BUY_PROPERTY" }
  | { type: "DECLINE_BUY" }
  | { type: "BID"; playerId: string; amount: number }
  | { type: "PASS_AUCTION"; playerId: string }
  | { type: "PAY_DEBT" }
  | { type: "DECLARE_BANKRUPTCY" }
  | { type: "END_TURN" }
  | { type: "FORCE_END_TURN"; turnToken?: string }
  | { type: "DISMISS_CARD" }
  | { type: "BUILD"; tileIndex: number }
  | { type: "SELL_BUILDING"; tileIndex: number }
  | { type: "SELL_PROPERTY"; tileIndex: number }
  | { type: "MORTGAGE"; tileIndex: number }
  | { type: "UNMORTGAGE"; tileIndex: number }
  | { type: "PROPOSE_TRADE"; trade: TradeProposal }
  | { type: "COUNTER_TRADE"; trade: TradeProposal; counterOf: number }
  | { type: "RESPOND_TRADE"; playerId: string; tradeId: number; accept: boolean };
