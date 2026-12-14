import type { CardData, CardDeck, CountryId, TileData } from "./types";

export const COUNTRIES: Record<
  CountryId,
  { name: string; flag: string; color: string }
> = {
  brazil: { name: "Brazil", flag: "🇧🇷", color: "#a06a2c" },
  israel: { name: "Israel", flag: "🇮🇱", color: "#38bdf8" },
  italy: { name: "Italy", flag: "🇮🇹", color: "#ec4899" },
  germany: { name: "Germany", flag: "🇩🇪", color: "#f97316" },
  china: { name: "China", flag: "🇨🇳", color: "#ef4444" },
  france: { name: "France", flag: "🇫🇷", color: "#eab308" },
  uk: { name: "United Kingdom", flag: "🇬🇧", color: "#22c55e" },
  usa: { name: "United States", flag: "🇺🇸", color: "#3b82f6" },
};

const city = (
  index: number,
  name: string,
  country: CountryId,
  price: number,
  buildCost: number,
  base: number,
  fullSet: number,
  houses: [number, number, number, number, number],
  mortgageValue: number,
): TileData => {
  const c = COUNTRIES[country];
  return {
    index,
    name,
    type: "city",
    country,
    flag: c.flag,
    color: c.color,
    price,
    buildCost,
    mortgageValue,
    rent: { base, fullSet, houses },
  };
};

// 40 tiles, clockwise starting from Start (index 0).
export const BOARD_TILES: TileData[] = [
  { index: 0, name: "Start", type: "start", color: "#7c3aed" },

  city(1, "Salvador", "brazil", 60, 50, 2, 4, [10, 30, 90, 160, 250], 30),
  { index: 2, name: "Treasure", type: "treasure", color: "#f59e0b" },
  city(3, "Rio", "brazil", 60, 50, 4, 8, [20, 60, 180, 320, 450], 30),
  { index: 4, name: "Income Tax", type: "tax", taxKind: "income", color: "#94a3b8" },

  { index: 5, name: "TLV Airport", type: "airport", price: 200, mortgageValue: 100, color: "#64748b" },
  city(6, "Tel Aviv", "israel", 100, 50, 6, 12, [30, 90, 270, 400, 550], 50),
  { index: 7, name: "Surprise", type: "surprise", color: "#6366f1" },
  city(8, "Haifa", "israel", 100, 50, 6, 12, [30, 90, 270, 400, 550], 50),
  city(9, "Jerusalem", "israel", 120, 50, 8, 16, [40, 100, 300, 450, 600], 60),

  { index: 10, name: "In Prison / Passing By", type: "jail", color: "#475569" },

  city(11, "Venice", "italy", 140, 100, 10, 20, [50, 150, 450, 625, 750], 70),
  { index: 12, name: "Electric Company", type: "company", price: 150, mortgageValue: 75, color: "#14b8a6" },
  city(13, "Milan", "italy", 140, 100, 10, 20, [50, 150, 450, 625, 750], 70),
  city(14, "Rome", "italy", 160, 100, 12, 24, [60, 180, 500, 700, 900], 80),
  { index: 15, name: "MUC Airport", type: "airport", price: 200, mortgageValue: 100, color: "#64748b" },
  city(16, "Frankfurt", "germany", 180, 100, 14, 28, [70, 200, 550, 750, 950], 90),
  { index: 17, name: "Treasure", type: "treasure", color: "#f59e0b" },
  city(18, "Munich", "germany", 180, 100, 14, 28, [70, 200, 550, 750, 950], 90),
  city(19, "Berlin", "germany", 200, 100, 16, 32, [80, 220, 600, 800, 1000], 100),

  { index: 20, name: "Vacation", type: "vacation", color: "#0ea5e9" },

  city(21, "Shenzhen", "china", 220, 150, 18, 36, [90, 250, 700, 875, 1050], 110),
  { index: 22, name: "Surprise", type: "surprise", color: "#6366f1" },
  city(23, "Beijing", "china", 220, 150, 18, 36, [90, 250, 700, 875, 1050], 110),
  city(24, "Shanghai", "china", 240, 150, 20, 40, [100, 300, 750, 925, 1100], 120),
  { index: 25, name: "CDG Airport", type: "airport", price: 200, mortgageValue: 100, color: "#64748b" },
  city(26, "Lyon", "france", 260, 150, 22, 44, [110, 330, 800, 975, 1150], 130),
  city(27, "Toulouse", "france", 260, 150, 22, 44, [110, 330, 800, 975, 1150], 130),
  { index: 28, name: "Water Company", type: "company", price: 150, mortgageValue: 75, color: "#14b8a6" },
  city(29, "Paris", "france", 280, 150, 24, 48, [120, 360, 850, 1025, 1200], 140),

  { index: 30, name: "Go to Prison", type: "gotoJail", color: "#dc2626" },

  city(31, "Liverpool", "uk", 300, 200, 26, 52, [130, 390, 900, 1100, 1275], 150),
  city(32, "Manchester", "uk", 300, 200, 26, 52, [130, 390, 900, 1100, 1275], 150),
  { index: 33, name: "Treasure", type: "treasure", color: "#f59e0b" },
  city(34, "London", "uk", 320, 200, 28, 56, [150, 450, 1000, 1200, 1400], 160),
  { index: 35, name: "JFK Airport", type: "airport", price: 200, mortgageValue: 100, color: "#64748b" },
  { index: 36, name: "Surprise", type: "surprise", color: "#6366f1" },
  city(37, "San Francisco", "usa", 350, 200, 35, 70, [175, 500, 1100, 1300, 1500], 175),
  { index: 38, name: "Luxury Tax", type: "tax", taxKind: "luxury", color: "#94a3b8" },
  city(39, "New York", "usa", 400, 200, 50, 100, [200, 600, 1400, 1700, 2000], 200),
];

export const TILE_BY_INDEX: TileData[] = BOARD_TILES;

export const CLASSIC_MAP = {
  id: "classic",
  name: "Classic World Tour",
  description: "The original 40-tile board.",
  side: 11,
  jailIndex: 10,
  tiles: BOARD_TILES,
};

export const BOARD_SIZE = 11;

/** Maps a tile index to its {row, col} position on the 11x11 grid. */
export function tileGridPosition(index: number): { row: number; col: number } {
  if (index === 0) return { row: 0, col: 0 };
  if (index >= 1 && index <= 9) return { row: 0, col: index };
  if (index === 10) return { row: 0, col: 10 };
  if (index >= 11 && index <= 19) return { row: index - 10, col: 10 };
  if (index === 20) return { row: 10, col: 10 };
  if (index >= 21 && index <= 29) return { row: 10, col: 30 - index };
  if (index === 30) return { row: 10, col: 0 };
  if (index >= 31 && index <= 39) return { row: 40 - index, col: 0 };
  throw new Error(`Invalid tile index ${index}`);
}

export const JAIL_INDEX = 10;

export const AIRPORT_RENTS = [25, 50, 100, 200];

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const T = (kind: CardData["kind"], text: string, extra: Partial<CardData> = {}): CardData => ({
  id: 0,
  deck: "treasure",
  text,
  kind,
  ...extra,
});

const S = (kind: CardData["kind"], text: string, extra: Partial<CardData> = {}): CardData => ({
  id: 0,
  deck: "surprise",
  text,
  kind,
  ...extra,
});

export const TREASURE_CARDS: CardData[] = [
  T("advanceToStart", "Advance to Start and collect $200."),
  T("goToJail", "Go to Prison. Move directly without passing Start."),
  T("pardon", "Pardon card! Use it to leave Prison free, or trade it."),
  T("collect", "You found a wallet containing some cash. Collect $200.", { amount: 200 }),
  T("collect", "Tax refund! Collect $100 from the bank.", { amount: 100 }),
  T("collect", "From gift cards you get $100.", { amount: 100 }),
  T("collect", "You received $100 from your sibling.", { amount: 100 }),
  T("collect", "From trading stocks you earned $50.", { amount: 50 }),
  T("collect", "Beneficial business decisions. Collect $25.", { amount: 25 }),
  T("collect", "Happy holidays! Collect $20.", { amount: 20 }),
  T("collect", "You won third prize in a lottery. Collect $15.", { amount: 15 }),
  T("collectFromPlayers", "You host a party. Collect $50 from every other active player.", { amount: 50 }),
  T("collectFromPlayers", "Happy birthday! Collect $10 from every other active player.", { amount: 10 }),
  T("pay", "Your car has run out of gas. Pay $50.", { amount: 50 }),
  T("pay", "Your phone died. Pay $50.", { amount: 50 }),
  T("pay", "Car rental insurance. Pay $60.", { amount: 60 }),
  T("payPerBuilding", "Time to renovate! Pay $30 per house and $120 per hotel.", { perHouse: 30, perHotel: 120 }),
];

export const SURPRISE_CARDS: CardData[] = [
  S("advanceToStart", "Advance to Start and collect $200."),
  S("goToJail", "Go to Prison. Move directly without passing Start."),
  S("pardon", "Pardon card! Use it to leave Prison free, or trade it."),
  S("advanceToTile", "Advance to New York. Collect $200 if you pass Start.", { targetTile: 39 }),
  S("advanceToTile", "Advance to Shanghai. Collect $200 if you pass Start.", { targetTile: 24 }),
  S("advanceToTile", "Advance to Venice. Collect $200 if you pass Start.", { targetTile: 11 }),
  S("advanceToTile", "Take a trip to TLV Airport. Collect $200 if you pass Start.", { targetTile: 5 }),
  S("advanceToNext", "Advance to the next airport. Collect $200 if you pass Start.", { nextOf: "airport" }),
  S("advanceToNext", "Advance to the next company. Collect $200 if you pass Start.", { nextOf: "company" }),
  S("goBack", "Go back 3 steps and trigger the destination tile.", { steps: 3 }),
  S("collect", "You have a new investment. Collect $150.", { amount: 150 }),
  S("collect", "From a scholarship you get $100.", { amount: 100 }),
  S("collect", "Stock agency pays you a dividend. Collect $60.", { amount: 60 }),
  S("pay", "Pay tax of $20.", { amount: 20 }),
  S("pay", "Your cousin needs financial assistance. Pay $50.", { amount: 50 }),
  S("payToPlayers", "You lost a bet. Pay $50 to every other active player.", { amount: 50 }),
  S("payPerBuilding", "Redesign your properties! Pay $25 per house and $100 per hotel.", { perHouse: 25, perHotel: 100 }),
];

// Fix deck ownership for surprise cards (helpers above set deck explicitly)
TREASURE_CARDS.forEach((c) => (c.deck = "treasure"));
SURPRISE_CARDS.forEach((c) => (c.deck = "surprise"));

let nextCardId = 1;
export function assignCardIds(cards: CardData[]): CardData[] {
  return cards.map((c) => ({ ...c, id: nextCardId++ }));
}

/** Build a shuffled tape: several full-deck shuffles so drawing cycles the deck. */
export function buildCardTape(deck: CardDeck): CardData[] {
  const base = deck === "treasure" ? TREASURE_CARDS : SURPRISE_CARDS;
  const tape: CardData[] = [];
  for (let i = 0; i < 4; i++) {
    tape.push(...shuffle(base));
  }
  return tape;
}
