import { nextBotAction, pendingBotTradeAction } from "./ai";
import { createInitialState, gameReducer } from "./engine";
import type { GameAction, GameState, RoomSettings } from "./types";

export interface RoomPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  isBot: boolean;
}

export type RoomStatus = "lobby" | "playing" | "over";

export interface RoomSnapshot {
  code: string;
  hostId: string;
  status: RoomStatus;
  players: RoomPlayer[];
  settings: RoomSettings;
  paused: boolean;
  game: GameState | null;
  version: number;
}

interface Room extends RoomSnapshot {
  createdAt: number;
  updatedAt: number;
  botTimer: ReturnType<typeof setTimeout> | null;
  listeners: Set<(snapshot: RoomSnapshot) => void>;
}

export type RoomRequest =
  | { kind: "settings"; settings: Partial<RoomSettings> }
  | { kind: "addBot" }
  | { kind: "removeBot"; playerId: string }
  | { kind: "start" }
  | { kind: "pause"; paused: boolean }
  | { kind: "lobby" }
  | { kind: "game"; action: GameAction };

const AVATARS = ["🦊", "🐼", "🐸", "🐵", "🦁", "🐯", "🐙", "🦄", "🐨", "🐹"];
const COLORS = [
  "#ef4444",
  "#3b82f6",
  "#22c55e",
  "#f59e0b",
  "#a855f7",
  "#ec4899",
  "#14b8a6",
  "#f97316",
];
const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const MAX_PLAYERS = 8;
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const BOT_DELAY_MS = 800;

export const DEFAULT_SETTINGS: RoomSettings = {
  startingCash: 1500,
  x2Rent: true,
  evenBuild: true,
  auction: true,
  mortgage: true,
  vacationCash: false,
  noRentInPrison: false,
  teams: false,
  turnClock: true,
};

const globalStore = globalThis as unknown as { __monopolyRooms?: Map<string, Room> };
const rooms: Map<string, Room> = (globalStore.__monopolyRooms ??= new Map());

function randomId(): string {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}

function randomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

/** Rooms created before trades became a list still hold a single offer. */
function normalizeGame<T extends GameState | null>(game: T): T {
  if (game && !game.pendingTrades) game.pendingTrades = [];
  return game;
}

function snapshotOf(room: Room): RoomSnapshot {
  normalizeGame(room.game);
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    players: room.players,
    settings: room.settings,
    paused: room.paused,
    game: room.game,
    version: room.version,
  };
}

function touch(room: Room) {
  room.version += 1;
  room.updatedAt = Date.now();
  const snapshot = snapshotOf(room);
  for (const listener of room.listeners) listener(snapshot);
}

function purgeStaleRooms() {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      if (room.botTimer) clearTimeout(room.botTimer);
      rooms.delete(code);
    }
  }
}

function newPlayer(room: Room, name: string, isBot: boolean): RoomPlayer {
  const used = room.players.length;
  return {
    id: `p${randomId()}`,
    name: name.slice(0, 20),
    avatar: AVATARS[used % AVATARS.length],
    color: COLORS[used % COLORS.length],
    isBot,
  };
}

export function createRoom(hostName: string): { code: string; playerId: string } {
  purgeStaleRooms();
  let code = randomCode();
  while (rooms.has(code)) code = randomCode();
  const room: Room = {
    code,
    hostId: "",
    status: "lobby",
    players: [],
    settings: { ...DEFAULT_SETTINGS },
    paused: false,
    game: null,
    version: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    botTimer: null,
    listeners: new Set(),
  };
  const host = newPlayer(room, hostName, false);
  room.hostId = host.id;
  room.players.push(host);
  rooms.set(code, room);
  return { code, playerId: host.id };
}

export function joinRoom(
  code: string,
  name: string,
): { playerId: string } | { error: string } {
  const room = rooms.get(code);
  if (!room) return { error: "Room not found" };
  if (room.status !== "lobby") return { error: "Game already started" };
  if (room.players.length >= MAX_PLAYERS) return { error: "Room is full" };
  const player = newPlayer(room, name, false);
  room.players.push(player);
  touch(room);
  return { playerId: player.id };
}

export function getSnapshot(code: string): RoomSnapshot | null {
  const room = rooms.get(code);
  return room ? snapshotOf(room) : null;
}

export function roomExists(code: string): boolean {
  return rooms.has(code);
}

export function subscribe(
  code: string,
  listener: (snapshot: RoomSnapshot) => void,
): (() => void) | null {
  const room = rooms.get(code);
  if (!room) return null;
  room.listeners.add(listener);
  return () => {
    room.listeners.delete(listener);
  };
}

function gameActionAllowed(room: Room, playerId: string, action: GameAction): boolean {
  const game = room.game;
  if (!game) return false;
  const me = game.players.find((p) => p.id === playerId);
  if (!me || me.bankrupt) return false;
  const current = game.players[game.currentPlayerIndex];

  switch (action.type) {
    case "PROPOSE_TRADE":
      return action.trade.proposerId === playerId && action.trade.partnerId !== playerId;
    case "COUNTER_TRADE":
      // only the player an offer is waiting on may answer it, as themselves
      return (
        action.trade.proposerId === playerId &&
        game.pendingTrades.some(
          (t) => t.id === action.counterOf && t.awaiting === playerId,
        )
      );
    case "RESPOND_TRADE":
      // only the addressed player may accept or reject
      return (
        action.playerId === playerId &&
        game.pendingTrades.some(
          (t) => t.id === action.tradeId && t.awaiting === playerId,
        )
      );
    case "BID":
    case "PASS_AUCTION":
      return action.playerId === playerId;
    case "FORCE_END_TURN":
      // any player's client may report that the turn clock expired
      return true;
    default:
      return current.id === playerId;
  }
}

function scheduleBots(room: Room) {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.status !== "playing" || room.paused || !room.game) return;
  if (room.game.phase === "gameOver") return;

  const action = pendingBotTradeAction(room.game) ?? nextBotAction(room.game);
  if (!action) return;

  room.botTimer = setTimeout(() => {
    room.botTimer = null;
    if (!room.game || room.paused || room.status !== "playing") return;
    room.game = gameReducer(room.game, action);
    if (room.game.phase === "gameOver") room.status = "over";
    touch(room);
    scheduleBots(room);
  }, BOT_DELAY_MS);
}

function startGame(room: Room) {
  if (room.players.length < 2) throw new Error("Need at least 2 players");
  const players = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    avatar: p.avatar,
    cash: room.settings.startingCash,
    position: 0,
    inJail: false,
    jailTurns: 0,
    pardons: 0,
    properties: [],
    buildings: {},
    mortgaged: [],
    bankrupt: false,
    isBot: p.isBot,
    turnsSkipped: 0,
    teamId: null,
  }));
  room.game = createInitialState(players, { ...room.settings });
  room.status = "playing";
  room.paused = false;
  touch(room);
  scheduleBots(room);
}

export async function handleRoomAction(
  code: string,
  playerId: string,
  request: RoomRequest,
): Promise<{ ok: boolean; error?: string }> {
  const room = rooms.get(code);
  if (!room) return { ok: false, error: "Room not found" };
  normalizeGame(room.game);
  const actor = room.players.find((p) => p.id === playerId && !p.isBot);
  if (!actor) return { ok: false, error: "Not in this room" };
  const isHost = playerId === room.hostId;

  switch (request.kind) {
    case "settings": {
      if (!isHost) return { ok: false, error: "Only the host can change rules" };
      if (room.status !== "lobby") return { ok: false, error: "Game already started" };
      room.settings = { ...room.settings, ...request.settings };
      touch(room);
      return { ok: true };
    }
    case "addBot": {
      if (!isHost) return { ok: false, error: "Only the host can add bots" };
      if (room.status !== "lobby") return { ok: false, error: "Game already started" };
      if (room.players.length >= MAX_PLAYERS) return { ok: false, error: "Room is full" };
      room.players.push(newPlayer(room, `Bot ${room.players.length}`, true));
      touch(room);
      return { ok: true };
    }
    case "removeBot": {
      if (!isHost) return { ok: false, error: "Only the host can remove bots" };
      if (room.status !== "lobby") return { ok: false, error: "Game already started" };
      const bot = room.players.find((p) => p.id === request.playerId && p.isBot);
      if (!bot) return { ok: false, error: "Bot not found" };
      room.players = room.players.filter((p) => p.id !== bot.id);
      touch(room);
      return { ok: true };
    }
    case "start": {
      if (!isHost) return { ok: false, error: "Only the host can start" };
      if (room.status !== "lobby") return { ok: false, error: "Already started" };
      try {
        startGame(room);
      } catch (error) {
        return { ok: false, error: (error as Error).message };
      }
      return { ok: true };
    }
    case "lobby": {
      if (!isHost) return { ok: false, error: "Only the host can reset" };
      if (room.status === "playing") return { ok: false, error: "Game in progress" };
      if (room.botTimer) clearTimeout(room.botTimer);
      room.botTimer = null;
      room.game = null;
      room.status = "lobby";
      room.paused = false;
      touch(room);
      return { ok: true };
    }
    case "pause": {
      room.paused = request.paused;
      touch(room);
      if (!room.paused) scheduleBots(room);
      return { ok: true };
    }
    case "game": {
      if (room.status !== "playing" || !room.game) {
        return { ok: false, error: "Game is not running" };
      }
      if (room.paused) return { ok: false, error: "Game is paused" };
      let action = request.action;
      if (action.type === "ROLL_DICE") {
        // dice are authoritative on the server
        const d1 = 1 + Math.floor(Math.random() * 6);
        const d2 = 1 + Math.floor(Math.random() * 6);
        action = { type: "ROLL_DICE", dice: [d1, d2] };
      }
      if (!gameActionAllowed(room, playerId, action)) {
        return { ok: false, error: "Not your move" };
      }
      room.game = gameReducer(room.game, action);
      if (room.game.phase === "gameOver") room.status = "over";
      touch(room);
      scheduleBots(room);
      return { ok: true };
    }
    default:
      return { ok: false, error: "Unknown action" };
  }
}
