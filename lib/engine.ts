import {
  AIRPORT_RENTS,
  BOARD_TILES,
  CLASSIC_MAP,
  JAIL_INDEX,
  buildCardTape,
  shuffle,
} from "./board";
import type {
  CardData,
  CardDeck,
  CountryId,
  GameAction,
  GameState,
  PlayerState,
  RoomSettings,
  TradeProposal,
} from "./types";
import { fmt } from "./utils";

const START_BONUS = 200;
const LAND_ON_START = 300;
const JAIL_FINE = 50;

let logSeq = 0;
let moveSeq = 0;
let tradeSeq = 0;

// ---------------------------------------------------------------------------
// State helpers
// ---------------------------------------------------------------------------

function current(s: GameState): PlayerState {
  return s.players[s.currentPlayerIndex];
}

export function activePlayers(s: GameState): PlayerState[] {
  return s.players.filter((p) => !p.bankrupt);
}

export function ownerOf(s: GameState, tileIndex: number): PlayerState | null {
  return (
    s.players.find((p) => !p.bankrupt && p.properties.includes(tileIndex)) ?? null
  );
}

/** City indices for a colour group on the active map. */
export function mapCityIndices(game: GameState, country: string): number[] {
  return game.map.tiles
    .filter((t) => t.type === "city" && t.country === country)
    .map((t) => t.index);
}

export function countryCityIndices(country: CountryId): number[] {
  return BOARD_TILES.filter(
    (t) => t.type === "city" && t.country === country,
  ).map((t) => t.index);
}

function isTeammate(s: GameState, aId: string, bId: string): boolean {
  if (!s.settings.teams) return false;
  const a = s.players.find((p) => p.id === aId);
  const b = s.players.find((p) => p.id === bId);
  return !!a && !!b && a.teamId != null && a.teamId === b.teamId;
}

export function ownsFullSet(
  s: GameState,
  playerId: string,
  country: string,
): boolean {
  const owner = s.players.find((p) => p.id === playerId);
  if (!owner) return false;
  return mapCityIndices(s, country).every((idx) => {
    const o = ownerOf(s, idx);
    if (!o) return false;
    if (o.id === playerId) return true;
    return s.settings.teams && owner.teamId != null && o.teamId === owner.teamId;
  });
}

export function netWorth(s: GameState, p: PlayerState): number {
  let value = p.cash;
  for (const idx of p.properties) {
    const t = BOARD_TILES[idx];
    const buildings = p.buildings[idx] ?? 0;
    if (p.mortgaged.includes(idx)) {
      value += t.mortgageValue ?? 0;
    } else {
      value += (t.price ?? 0) + buildings * (t.buildCost ?? 0);
    }
  }
  return value;
}

function log(s: GameState, text: string, tone: "info" | "good" | "bad" | "neutral" = "info") {
  // keep ids unique per game even if the module counter was reset (HMR, restores)
  const last = s.log.length > 0 ? s.log[s.log.length - 1].id : 0;
  if (last > logSeq) logSeq = last;
  s.log.push({ id: ++logSeq, text, tone });
}

function setDice(s: GameState, dice: [number, number]) {
  s.dice = dice;
  s.lastDiceSum = dice[0] + dice[1];
}

// ---------------------------------------------------------------------------
// Rent calculation
// ---------------------------------------------------------------------------

export function calculateRent(
  s: GameState,
  tileIndex: number,
  ownerId: string,
  diceSum: number,
): number {
  const owner = s.players.find((p) => p.id === ownerId);
  const tile = BOARD_TILES[tileIndex];
  if (!owner || owner.mortgaged.includes(tileIndex)) return 0;
  if (tile.type === "city") {
    const buildings = owner.buildings[tileIndex] ?? 0;
    if (buildings > 0) return tile.rent!.houses[buildings - 1];
    if (
      s.settings.x2Rent &&
      tile.country &&
      ownsFullSet(s, ownerId, tile.country)
    ) {
      return tile.rent!.fullSet;
    }
    return tile.rent!.base;
  }
  if (tile.type === "airport") {
    const count = owner.properties.filter(
      (i) => BOARD_TILES[i].type === "airport",
    ).length;
    return AIRPORT_RENTS[Math.min(count, 4) - 1] ?? 200;
  }
  if (tile.type === "company") {
    const count = owner.properties.filter(
      (i) => BOARD_TILES[i].type === "company",
    ).length;
    return (count >= 2 ? 10 : 4) * diceSum;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

/**
 * Charge a player. Pays what they can now; if they cannot cover the full
 * amount, they enter the debt phase with the remainder.
 */
function charge(
  s: GameState,
  payer: PlayerState,
  amount: number,
  creditorId: string | null,
  reason: string,
) {
  const canPay = Math.min(payer.cash, amount);
  payer.cash -= canPay;
  if (creditorId) {
    const creditor = s.players.find((p) => p.id === creditorId);
    if (creditor) creditor.cash += canPay;
  } else if (s.settings.vacationCash) {
    s.vacationPot += canPay;
  }
  if (canPay > 0) {
    log(
      s,
      `${payer.name} pays ${fmt(canPay)} to ${creditorId ? s.players.find((p) => p.id === creditorId)!.name : "the bank"}.`,
      "bad",
    );
  }
  const remaining = amount - canPay;
  if (remaining > 0) {
    s.debt = { owed: remaining, creditorId, reason, debtor: payer.id };
    s.phase = "debt";
    log(
      s,
      `${payer.name} still owes ${fmt(remaining)} and must raise funds or go bankrupt.`,
      "bad",
    );
  }
}

// ---------------------------------------------------------------------------
// Board movement
// ---------------------------------------------------------------------------

function movePlayer(s: GameState, p: PlayerState, steps: number) {
  const start = p.position;
  const end = (start + steps) % 40;
  p.position = end;
  s.lastMove = {
    seq: ++moveSeq,
    playerId: p.id,
    from: start,
    to: end,
    steps,
    forward: true,
  };
  if (start + steps >= 40) {
    if (end === 0) {
      p.cash += LAND_ON_START;
      log(s, `${p.name} lands on Start and collects ${fmt(LAND_ON_START)}.`, "good");
    } else {
      p.cash += START_BONUS;
      log(s, `${p.name} passes Start and collects ${fmt(START_BONUS)}.`, "good");
    }
  }
}

function moveBackward(s: GameState, p: PlayerState, steps: number) {
  p.position = (p.position - steps + 40) % 40;
  s.lastMove = {
    seq: ++moveSeq,
    playerId: p.id,
    from: (p.position + steps) % 40,
    to: p.position,
    steps,
    forward: false,
  };
}

/** Used by cards that jump the player somewhere else on the board. */
function jumpTo(s: GameState, p: PlayerState, target: number) {
  const from = p.position;
  p.position = target;
  const steps = (target - from + 40) % 40;
  s.lastMove = {
    seq: ++moveSeq,
    playerId: p.id,
    from,
    to: target,
    steps,
    forward: true,
  };
}

/** Used when the player is moved without walking the board (jail). */
function sendToJail(s: GameState, p: PlayerState) {
  const from = p.position;
  p.position = JAIL_INDEX;
  p.inJail = true;
  p.jailTurns = 0;
  s.doublesCount = 0;
  s.lastMove = {
    seq: ++moveSeq,
    playerId: p.id,
    from,
    to: JAIL_INDEX,
    steps: 0,
    forward: true,
  };
}

function drawNextCard(s: GameState, deck: CardDeck): CardData {
  const isTreasure = deck === "treasure";
  const tape = isTreasure ? s.treasureTape : s.surpriseTape;
  const idx = isTreasure ? s.treasureIndex : s.surpriseIndex;
  const card = tape[idx % tape.length];
  if (isTreasure) s.treasureIndex = (idx + 1) % tape.length;
  else s.surpriseIndex = (idx + 1) % tape.length;
  return card;
}

/**
 * Applies a card's effects. Returns true if the player's position changed
 * (so the caller can re-resolve the landing).
 */
function applyCardEffects(s: GameState, p: PlayerState, card: CardData): boolean {
  switch (card.kind) {
    case "advanceToStart": {
      jumpTo(s, p, 0);
      p.cash += LAND_ON_START;
      log(s, `${p.name} advances to Start and collects ${fmt(LAND_ON_START)}.`, "good");
      return true;
    }
    case "goToJail": {
      sendToJail(s, p);
      log(s, `${p.name} is sent to Prison!`, "bad");
      return false;
    }
    case "pardon": {
      p.pardons += 1;
      log(s, `${p.name} receives a Pardon card.`, "good");
      return false;
    }
    case "collect": {
      p.cash += card.amount ?? 0;
      log(s, `${p.name} collects ${fmt(card.amount ?? 0)}.`, "good");
      return false;
    }
    case "collectFromPlayers": {
      for (const other of activePlayers(s)) {
        if (other.id === p.id) continue;
        forcePay(s, other, card.amount ?? 0, p.id);
      }
      return false;
    }
    case "pay": {
      charge(s, p, card.amount ?? 0, null, card.text);
      return false;
    }
    case "payToPlayers": {
      for (const other of activePlayers(s)) {
        if (other.id === p.id || p.bankrupt) continue;
        forcePay(s, p, card.amount ?? 0, other.id);
      }
      return false;
    }
    case "payPerBuilding": {
      let total = 0;
      for (const idx of p.properties) {
        const b = p.buildings[idx] ?? 0;
        if (b === 5) total += card.perHotel ?? 0;
        else total += b * (card.perHouse ?? 0);
      }
      if (total > 0) {
        log(s, `${p.name} must pay ${fmt(total)} for property upkeep.`, "bad");
        charge(s, p, total, null, card.text);
      }
      return false;
    }
    case "advanceToTile": {
      const target = card.targetTile ?? 0;
      const passed = target < p.position;
      jumpTo(s, p, target);
      if (passed) {
        p.cash += START_BONUS;
        log(s, `${p.name} passes Start and collects ${fmt(START_BONUS)}.`, "good");
      }
      return true;
    }
    case "advanceToNext": {
      const type = card.nextOf === "company" ? "company" : "airport";
      const ahead = BOARD_TILES.filter(
        (t) => t.type === type && t.index > p.position,
      );
      const target = ahead.length > 0 ? ahead[0].index : BOARD_TILES.find((t) => t.type === type)!.index;
      const passed = target < p.position;
      jumpTo(s, p, target);
      if (passed) {
        p.cash += START_BONUS;
        log(s, `${p.name} passes Start and collects ${fmt(START_BONUS)}.`, "good");
      }
      return true;
    }
    case "goBack": {
      moveBackward(s, p, card.steps ?? 3);
      log(s, `${p.name} goes back ${card.steps ?? 3} steps.`, "neutral");
      return true;
    }
    default:
      return false;
  }
}

/** A player must pay; if they cannot, they go bankrupt to the recipient. */
function forcePay(s: GameState, payer: PlayerState, amount: number, recipientId: string) {
  if (payer.bankrupt) return;
  const recipient = s.players.find((p) => p.id === recipientId);
  if (!recipient) return;
  if (payer.cash >= amount) {
    payer.cash -= amount;
    recipient.cash += amount;
    log(s, `${payer.name} pays ${fmt(amount)} to ${recipient.name}.`, "bad");
  } else {
    const remaining = payer.cash;
    payer.cash = 0;
    recipient.cash += remaining;
    log(
      s,
      `${payer.name} cannot pay ${fmt(amount)} to ${recipient.name} and goes bankrupt!`,
      "bad",
    );
    transferAssetsTo(s, payer, recipientId);
  }
}

/**
 * Resolves a landing on the current tile. Returns true when a decision phase
 * is now pending (buy / auction / debt / card).
 */
function landOn(s: GameState, p: PlayerState): boolean {
  let cardDrawn = false;
  for (let i = 0; i < 32; i++) {
    const tile = BOARD_TILES[p.position];
    switch (tile.type) {
      case "start":
        return cardDrawn;
      case "city":
      case "airport":
      case "company": {
        const owner = ownerOf(s, p.position);
        if (!owner) {
          s.pendingTileIndex = p.position;
          s.phase = "buyDecision";
          return true;
        }
        if (owner.id === p.id || isTeammate(s, owner.id, p.id)) {
          return cardDrawn;
        }
        let rent = calculateRent(s, p.position, owner.id, s.lastDiceSum);
        if (owner.inJail && s.settings.noRentInPrison) {
          rent = 0;
          log(s, `${owner.name} is in prison and collects no rent.`, "neutral");
        }
        if (rent > 0) {
          log(
            s,
            `${p.name} lands on ${tile.name} (owned by ${owner.name}) and owes ${fmt(rent)} rent.`,
            "bad",
          );
          charge(s, p, rent, owner.id, `rent for ${tile.name}`);
          return s.phase === "debt" || cardDrawn;
        }
        return cardDrawn;
      }
      case "tax": {
        const amount =
          tile.taxKind === "income" ? Math.floor(netWorth(s, p) * 0.1) : 75;
        log(s, `${p.name} pays ${tile.name}: ${fmt(amount)}.`, "bad");
        charge(s, p, amount, null, tile.name);
        return s.phase === "debt" || cardDrawn;
      }
      case "treasure":
      case "surprise": {
        const card = drawNextCard(s, tile.type);
        s.drawnCard = card;
        cardDrawn = true;
        log(
          s,
          `${p.name} draws ${tile.type === "treasure" ? "Treasure" : "Surprise"}: ${card.text}`,
          card.kind === "pay" || card.kind === "payToPlayers" || card.kind === "payPerBuilding"
            ? "bad"
            : card.kind === "goToJail"
              ? "bad"
              : "good",
        );
        const moved = applyCardEffects(s, p, card);
        if (s.phase === "debt") return true;
        s.drawnCard = null;
        if (moved) continue;
        if (p.inJail) endTurn(s);
        else continueTurn(s);
        return false;
      }
      case "gotoJail": {
        sendToJail(s, p);
        log(s, `${p.name} goes to Prison!`, "bad");
        return cardDrawn;
      }
      case "jail": {
        log(s, `${p.name} is just visiting the prison.`, "neutral");
        return cardDrawn;
      }
      case "vacation": {
        p.turnsSkipped = 1;
        s.doublesCount = 0;
        if (s.settings.vacationCash && s.vacationPot > 0) {
          const amt = s.vacationPot;
          s.vacationPot = 0;
          p.cash += amt;
          log(
            s,
            `${p.name} goes on vacation and collects ${fmt(amt)} from the Vacation pot!`,
            "good",
          );
        } else {
          log(s, `${p.name} goes on vacation and skips their next turn.`, "neutral");
        }
        return cardDrawn;
      }
      default:
        return cardDrawn;
    }
  }
  return cardDrawn;
}

// ---------------------------------------------------------------------------
// Turn control
// ---------------------------------------------------------------------------

function checkGameOver(s: GameState): boolean {
  const active = activePlayers(s);
  if (active.length === 0) return false;
  if (s.settings.teams) {
    const firstTeam = active[0].teamId;
    if (
      firstTeam != null &&
      active.every((p) => p.teamId === firstTeam)
    ) {
      s.winnerIds = active.map((p) => p.id);
      s.phase = "gameOver";
      return true;
    }
    return false;
  }
  if (active.length === 1) {
    s.winnerIds = [active[0].id];
    s.phase = "gameOver";
    return true;
  }
  return false;
}

function endTurn(s: GameState) {
  if (checkGameOver(s)) return;
  s.doublesCount = 0;
  s.dice = [0, 0];
  s.pendingTileIndex = null;
  s.turnCount += 1;
  let idx = s.currentPlayerIndex;
  for (let guard = 0; guard < s.players.length * 2; guard++) {
    idx = (idx + 1) % s.players.length;
    const np = s.players[idx];
    if (np.bankrupt) continue;
    if (np.turnsSkipped > 0) {
      np.turnsSkipped -= 1;
      log(s, `${np.name} is on vacation and skips this turn.`, "neutral");
      continue;
    }
    break;
  }
  s.currentPlayerIndex = idx;
  s.hasRolled = false;
  s.phase = s.players[idx].inJail ? "jail" : "roll";
  log(s, `Turn ${s.turnCount}: ${s.players[idx].name}.`, "neutral");
}

/** Continue after a resolved landing: extra turn on doubles, otherwise end. */
function continueTurn(s: GameState) {
  if (checkGameOver(s)) return;
  const p = current(s);
  if (s.doublesCount > 0 && !p.inJail) {
    s.phase = "roll";
    log(s, `${p.name} rolled doubles and gets another turn.`, "info");
  } else {
    s.phase = "manage";
  }
}

// ---------------------------------------------------------------------------
// Bankruptcy
// ---------------------------------------------------------------------------

function transferAssetsTo(
  s: GameState,
  player: PlayerState,
  creditorId: string | null,
) {
  const creditor = creditorId
    ? s.players.find((p) => p.id === creditorId)
    : null;
  for (const idx of player.properties) {
    if (creditor) {
      creditor.properties.push(idx);
      creditor.buildings[idx] = player.buildings[idx] ?? 0;
      if (player.mortgaged.includes(idx)) creditor.mortgaged.push(idx);
    }
  }
  if (creditor) {
    creditor.cash += player.cash;
    creditor.pardons += player.pardons;
  }
  player.cash = 0;
  player.pardons = 0;
  player.properties = [];
  player.buildings = {};
  player.mortgaged = [];
  player.bankrupt = true;
  player.inJail = false;
  player.turnsSkipped = 0;
  s.pendingTrades = s.pendingTrades.filter(
    (t) =>
      t.proposal.proposerId !== player.id && t.proposal.partnerId !== player.id,
  );
  log(
    s,
    creditor
      ? `${player.name}'s assets transfer to ${creditor.name}.`
      : `${player.name}'s assets return to the bank.`,
    "bad",
  );
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

/** Drops offers that can no longer be honoured (sold cities, spent cash, ...). */
function pruneTrades(s: GameState) {
  if (s.pendingTrades.length === 0) return;
  const stillValid = s.pendingTrades.filter((t) => validateTrade(s, t.proposal));
  if (stillValid.length !== s.pendingTrades.length) s.pendingTrades = stillValid;
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const s = applyAction(structuredClone(state), action);
  pruneTrades(s);
  return s;
}

function applyAction(s: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "ROLL_DICE":
      return rollDice(s, action.dice);
    case "PAY_JAIL_FINE":
      return payJailFine(s);
    case "USE_PARDON":
      return exitJailWithPardon(s);
    case "BUY_PROPERTY":
      return buyProperty(s);
    case "DECLINE_BUY":
      return declineBuy(s);
    case "BID":
      return bid(s, action.playerId, action.amount);
    case "PASS_AUCTION":
      return passAuction(s, action.playerId);
    case "PAY_DEBT":
      return payDebt(s);
    case "DECLARE_BANKRUPTCY":
      return declareBankruptcy(s);
    case "END_TURN":
      return endTurnManually(s);
    case "FORCE_END_TURN":
      return forceEndTurn(s, action.turnToken);
    case "DISMISS_CARD":
      return dismissCard(s);
    case "BUILD":
      return build(s, action.tileIndex);
    case "SELL_BUILDING":
      return sellBuilding(s, action.tileIndex);
    case "SELL_PROPERTY":
      return sellPropertyToBank(s, action.tileIndex);
    case "MORTGAGE":
      return mortgage(s, action.tileIndex);
    case "UNMORTGAGE":
      return unmortgage(s, action.tileIndex);
    case "PROPOSE_TRADE":
      return proposeTrade(s, action.trade, null);
    case "COUNTER_TRADE":
      return proposeTrade(s, action.trade, action.counterOf);
    case "RESPOND_TRADE":
      return respondTrade(s, action.playerId, action.tradeId, action.accept);
    default:
      return s;
  }
}

// --- Turn actions ---

function rollDice(s: GameState, dice: [number, number]): GameState {
  if (s.phase === "gameOver") return s;
  const p = current(s);
  if (p.inJail) return rollInJail(s, dice);
  if (s.phase !== "roll") return s;

  setDice(s, dice);
  s.hasRolled = true;
  const isDouble = dice[0] === dice[1];
  const sum = dice[0] + dice[1];
  log(
    s,
    `${p.name} rolls ${dice[0]} + ${dice[1]} = ${sum}${isDouble ? " (doubles!)" : ""}.`,
    "info",
  );

  if (isDouble) {
    s.doublesCount += 1;
    if (s.doublesCount >= 3) {
      sendToJail(s, p);
      log(s, `${p.name} rolled three doubles in a row and goes to Prison!`, "bad");
      endTurn(s);
      return s;
    }
  } else {
    s.doublesCount = 0;
  }

  movePlayer(s, p, sum);
  const pending = landOn(s, p);
  if (!pending) continueTurn(s);
  return s;
}

function rollInJail(s: GameState, dice: [number, number]): GameState {
  if (s.phase !== "jail") return s;
  const p = current(s);
  setDice(s, dice);
  s.hasRolled = true;
  const isDouble = dice[0] === dice[1];
  const sum = dice[0] + dice[1];
  log(s, `${p.name} rolls ${dice[0]} + ${dice[1]} = ${sum} in Prison.`, "info");

  if (isDouble) {
    s.doublesCount = 0;
    p.inJail = false;
    p.jailTurns = 0;
    log(s, `${p.name} rolls doubles and leaves Prison!`, "good");
    movePlayer(s, p, sum);
    const pending = landOn(s, p);
    if (!pending) endTurn(s);
    return s;
  }

  p.jailTurns += 1;
  if (p.jailTurns >= 3) {
    log(
      s,
      `${p.name} failed to roll doubles and must pay ${fmt(JAIL_FINE)} to leave.`,
      "bad",
    );
    charge(s, p, JAIL_FINE, null, "jail exit");
    if (s.debt) {
      s.debt.jailExitDice = dice;
      return s;
    }
    p.inJail = false;
    p.jailTurns = 0;
    movePlayer(s, p, sum);
    const pending = landOn(s, p);
    if (!pending) endTurn(s);
    return s;
  }

  log(s, `${p.name} stays in Prison (attempt ${p.jailTurns}/3).`, "neutral");
  endTurn(s);
  return s;
}

function payJailFine(s: GameState): GameState {
  const p = current(s);
  if (!p.inJail || s.phase !== "jail") return s;
  charge(s, p, JAIL_FINE, null, "jail fine");
  if (s.debt) return s;
  p.inJail = false;
  p.jailTurns = 0;
  log(s, `${p.name} pays ${fmt(JAIL_FINE)} to leave Prison.`, "neutral");
  s.phase = "roll";
  return s;
}

function exitJailWithPardon(s: GameState): GameState {
  const p = current(s);
  if (!p.inJail || p.pardons <= 0 || s.phase !== "jail") return s;
  p.pardons -= 1;
  p.inJail = false;
  p.jailTurns = 0;
  log(s, `${p.name} uses a Pardon card to leave Prison.`, "good");
  s.phase = "roll";
  return s;
}

function endTurnManually(s: GameState): GameState {
  if (s.phase === "gameOver") return s;
  const canEnd =
    s.phase === "manage" || (s.phase === "roll" && s.hasRolled);
  if (!canEnd) return s;
  endTurn(s);
  return s;
}

/** Timer expiry: resolve whatever is pending and pass the turn on. */
function forceEndTurn(s: GameState, turnToken?: string): GameState {
  if (s.phase === "gameOver") return s;
  // Ignore stale or duplicated timeout reports for a turn that already ended.
  const token = `${s.turnCount}-${s.currentPlayerIndex}`;
  if (turnToken && turnToken !== token) return s;
  switch (s.phase) {
    case "debt":
      return declareBankruptcy(s);
    case "buyDecision": {
      if (s.pendingTileIndex != null) {
        log(s, `${current(s).name} runs out of time and skips the purchase.`, "neutral");
      }
      s.pendingTileIndex = null;
      continueTurn(s);
      endTurn(s);
      return s;
    }
    case "auction": {
      log(s, "Time is up — the auction is resolved.", "neutral");
      finishAuction(s);
      endTurn(s);
      return s;
    }
    case "card": {
      s.drawnCard = null;
      continueTurn(s);
      endTurn(s);
      return s;
    }
    default:
      log(s, `${current(s).name} runs out of time.`, "neutral");
      endTurn(s);
      return s;
  }
}

function dismissCard(s: GameState): GameState {
  if (s.phase !== "card") return s;
  s.drawnCard = null;
  if (current(s).inJail) {
    endTurn(s);
  } else {
    continueTurn(s);
  }
  return s;
}

// --- Buy / auction ---

function buyProperty(s: GameState): GameState {
  const p = current(s);
  if (s.phase !== "buyDecision" || s.pendingTileIndex == null) return s;
  const idx = s.pendingTileIndex;
  const tile = BOARD_TILES[idx];
  if (p.cash < (tile.price ?? 0)) return s;
  p.cash -= tile.price!;
  p.properties.push(idx);
  p.properties.sort((a, b) => a - b);
  log(s, `${p.name} buys ${tile.name} for ${fmt(tile.price ?? 0)}.`, "good");
  s.pendingTileIndex = null;
  continueTurn(s);
  return s;
}

function declineBuy(s: GameState): GameState {
  const p = current(s);
  if (s.phase !== "buyDecision" || s.pendingTileIndex == null) return s;
  const idx = s.pendingTileIndex;
  const tile = BOARD_TILES[idx];
  log(s, `${p.name} declines to buy ${tile.name}.`, "neutral");
  s.pendingTileIndex = null;
  if (s.settings.auction) {
    startAuction(s, idx, p.id);
  } else {
    continueTurn(s);
  }
  return s;
}

function startAuction(s: GameState, tileIndex: number, landerId: string) {
  const active = activePlayers(s).map((p) => p.id);
  if (!active.length) {
    continueTurn(s);
    return;
  }
  const startIdx = active.indexOf(landerId);
  const participants =
    startIdx >= 0
      ? [...active.slice(startIdx), ...active.slice(0, startIdx)]
      : active;
  s.auction = {
    tileIndex,
    highestBid: 0,
    highestBidderId: null,
    participants,
    passed: [],
    currentBidderId: participants[0],
  };
  s.phase = "auction";
  log(s, `Auction for ${BOARD_TILES[tileIndex].name} starts at $2.`, "info");
}

function advanceAuction(s: GameState) {
  const a = s.auction!;
  const order = a.participants;
  const currentIdx = order.indexOf(a.currentBidderId);
  const remaining = order.filter((id) => !a.passed.includes(id));
  if (remaining.length <= 1) {
    finishAuction(s);
    return;
  }
  let next = -1;
  for (let i = 1; i <= order.length; i++) {
    const cand = order[(currentIdx + i) % order.length];
    if (!a.passed.includes(cand)) {
      next = (currentIdx + i) % order.length;
      break;
    }
  }
  if (next === -1) {
    finishAuction(s);
    return;
  }
  a.currentBidderId = order[next];
}

function bid(s: GameState, playerId: string, amount: number): GameState {
  const a = s.auction;
  if (!a || s.phase !== "auction") return s;
  if (playerId !== a.currentBidderId || a.passed.includes(playerId)) return s;
  const bidder = s.players.find((p) => p.id === playerId);
  if (!bidder || bidder.cash < amount) return s;
  if (amount <= a.highestBid) return s;
  if (a.highestBid === 0 && amount < 2) return s;
  a.highestBid = amount;
  a.highestBidderId = playerId;
  log(s, `${bidder.name} bids ${fmt(amount)}.`, "neutral");
  advanceAuction(s);
  return s;
}

function passAuction(s: GameState, playerId: string): GameState {
  const a = s.auction;
  if (!a || s.phase !== "auction") return s;
  if (playerId !== a.currentBidderId) return s;
  if (!a.passed.includes(playerId)) a.passed.push(playerId);
  const p = s.players.find((x) => x.id === playerId);
  log(s, `${p?.name ?? "Player"} passes.`, "neutral");
  advanceAuction(s);
  return s;
}

function finishAuction(s: GameState) {
  const a = s.auction;
  if (!a) return;
  const tile = BOARD_TILES[a.tileIndex];
  if (a.highestBidderId && a.highestBid > 0) {
    const winner = s.players.find((p) => p.id === a.highestBidderId);
    if (winner) {
      winner.cash -= a.highestBid;
      winner.properties.push(a.tileIndex);
      winner.properties.sort((x, y) => x - y);
      log(
        s,
        `${winner.name} wins ${tile.name} for ${fmt(a.highestBid)}.`,
        "good",
      );
    }
  } else {
    log(s, `${tile.name} goes unsold.`, "neutral");
  }
  s.auction = null;
  continueTurn(s);
}

// --- Debt / bankruptcy ---

/** Credits raised money straight to the debt's creditor (or the bank/pot). */
function applyDebtProceeds(s: GameState, p: PlayerState, amount: number): number {
  const d = s.debt;
  if (!d || amount <= 0) return amount;
  const paid = Math.min(d.owed, amount);
  if (d.creditorId) {
    const creditor = s.players.find((x) => x.id === d.creditorId);
    if (creditor) creditor.cash += paid;
  } else if (s.settings.vacationCash) {
    s.vacationPot += paid;
  }
  d.owed -= paid;
  return amount - paid;
}

/** Applies raised funds to the debt, refunding any excess as cash. */
function raiseMoney(s: GameState, p: PlayerState, amount: number) {
  const overflow = applyDebtProceeds(s, p, amount);
  if (overflow > 0) p.cash += overflow;
}

function debtPaidOff(s: GameState): boolean {
  if (!s.debt) return false;
  if (s.debt.owed > 0) return false;
  const d = s.debt;
  const p = current(s);
  log(s, `${p.name} has paid off the debt.`, "good");
  s.debt = null;
  if (d.reason === "jail fine") {
    p.inJail = false;
    p.jailTurns = 0;
    s.phase = "roll";
    return true;
  }
  if (d.reason === "jail exit") {
    p.inJail = false;
    p.jailTurns = 0;
    const dice = d.jailExitDice ?? [1, 1];
    movePlayer(s, p, dice[0] + dice[1]);
    const pending = landOn(s, p);
    if (!pending) endTurn(s);
    return true;
  }
  continueTurn(s);
  return true;
}

function payDebt(s: GameState): GameState {
  const p = current(s);
  const d = s.debt;
  if (!d || s.phase !== "debt") return s;
  if (p.cash < d.owed) return s;
  p.cash -= d.owed;
  if (d.creditorId) {
    const creditor = s.players.find((x) => x.id === d.creditorId);
    if (creditor) creditor.cash += d.owed;
  } else if (s.settings.vacationCash) {
    s.vacationPot += d.owed;
  }
  log(s, `${p.name} pays the remaining ${fmt(d.owed)}.`, "neutral");
  d.owed = 0;
  debtPaidOff(s);
  return s;
}

/** Sells a building-free property back to the bank for half its price. */
function sellPropertyToBank(s: GameState, tileIndex: number): GameState {
  const p = current(s);
  if (s.phase !== "debt" || !s.debt) return s;
  if (!p.properties.includes(tileIndex)) return s;
  if ((p.buildings[tileIndex] ?? 0) > 0) return s;

  const tile = BOARD_TILES[tileIndex];
  const mortgaged = p.mortgaged.includes(tileIndex);
  const proceeds = mortgaged ? 0 : Math.floor((tile.price ?? 0) / 2);

  p.properties = p.properties.filter((i) => i !== tileIndex);
  p.buildings[tileIndex] = 0;
  p.mortgaged = p.mortgaged.filter((i) => i !== tileIndex);

  log(
    s,
    `${p.name} sells ${tile.name} to the bank for ${fmt(proceeds)}.`,
    "neutral",
  );
  raiseMoney(s, p, proceeds);
  debtPaidOff(s);
  return s;
}

function declareBankruptcy(s: GameState): GameState {
  const p = current(s);
  const creditorId = s.debt?.creditorId ?? null;
  log(s, `${p.name} declares bankruptcy!`, "bad");
  transferAssetsTo(s, p, creditorId);
  s.debt = null;
  s.auction = null;
  s.pendingTileIndex = null;
  s.drawnCard = null;
  endTurn(s);
  return s;
}

// --- Property management ---

function build(s: GameState, tileIndex: number): GameState {
  const p = current(s);
  const tile = BOARD_TILES[tileIndex];
  if (tile.type !== "city" || !p.properties.includes(tileIndex)) return s;
  if (p.mortgaged.includes(tileIndex)) return s;
  const country = tile.country!;
  if (!ownsFullSet(s, p.id, country)) return s;
  const b = p.buildings[tileIndex] ?? 0;
  if (b >= 5) return s;
  if (s.settings.evenBuild) {
    const levels = countryCityIndices(country).map((i) => p.buildings[i] ?? 0);
    const min = Math.min(...levels);
    if (b !== min) return s;
  }
  if (p.cash < (tile.buildCost ?? 0)) return s;
  p.cash -= tile.buildCost!;
  p.buildings[tileIndex] = b + 1;
  const label = b + 1 === 5 ? "a Hotel" : `${b + 1} house${b + 1 > 1 ? "s" : ""}`;
  log(s, `${p.name} builds ${label} on ${tile.name}.`, "good");
  return s;
}

function sellBuilding(s: GameState, tileIndex: number): GameState {
  const p = current(s);
  const tile = BOARD_TILES[tileIndex];
  if (tile.type !== "city" || !p.properties.includes(tileIndex)) return s;
  const b = p.buildings[tileIndex] ?? 0;
  if (b <= 0) return s;
  if (s.settings.evenBuild) {
    const levels = countryCityIndices(tile.country!).map((i) => p.buildings[i] ?? 0);
    const max = Math.max(...levels);
    if (b !== max) return s;
  }
  const refund = Math.round((tile.buildCost ?? 0) * 0.5);
  p.buildings[tileIndex] = b - 1;
  log(
    s,
    `${p.name} sells a building on ${tile.name} for ${fmt(refund)}.`,
    "neutral",
  );
  if (s.phase === "debt" && s.debt) {
    raiseMoney(s, p, refund);
    debtPaidOff(s);
  } else {
    p.cash += refund;
  }
  return s;
}

function mortgage(s: GameState, tileIndex: number): GameState {
  const p = current(s);
  const tile = BOARD_TILES[tileIndex];
  if (!s.settings.mortgage) return s;
  if (!p.properties.includes(tileIndex)) return s;
  if (p.mortgaged.includes(tileIndex)) return s;
  if ((p.buildings[tileIndex] ?? 0) > 0) return s;
  p.mortgaged.push(tileIndex);
  p.cash += tile.mortgageValue ?? 0;
  log(s, `${p.name} mortgages ${tile.name} for ${fmt(tile.mortgageValue ?? 0)}.`, "neutral");
  return s;
}

function unmortgage(s: GameState, tileIndex: number): GameState {
  const p = current(s);
  const tile = BOARD_TILES[tileIndex];
  if (!p.mortgaged.includes(tileIndex)) return s;
  const cost = Math.round((tile.mortgageValue ?? 0) * 1.1);
  if (p.cash < cost) return s;
  p.cash -= cost;
  p.mortgaged = p.mortgaged.filter((i) => i !== tileIndex);
  log(s, `${p.name} unmortgages ${tile.name} for ${fmt(cost)}.`, "neutral");
  return s;
}

function validateTrade(s: GameState, trade: TradeProposal): boolean {
  const a = s.players.find((p) => p.id === trade.proposerId);
  const b = s.players.find((p) => p.id === trade.partnerId);
  if (!a || !b || a.bankrupt || b.bankrupt || a.id === b.id) return false;
  if (a.cash < trade.proposerCash || b.cash < trade.partnerCash) return false;
  if (a.pardons < trade.proposerPardons || b.pardons < trade.partnerPardons) {
    return false;
  }
  const validProps = (owner: PlayerState, list: number[]) =>
    list.every(
      (idx) =>
        owner.properties.includes(idx) &&
        !owner.mortgaged.includes(idx) &&
        (owner.buildings[idx] ?? 0) === 0,
    );
  if (!validProps(a, trade.proposerProperties)) return false;
  if (!validProps(b, trade.partnerProperties)) return false;
  const hasSomething =
    trade.proposerCash > 0 ||
    trade.partnerCash > 0 ||
    trade.proposerPardons > 0 ||
    trade.partnerPardons > 0 ||
    trade.proposerProperties.length > 0 ||
    trade.partnerProperties.length > 0;
  return hasSomething;
}

function applyTrade(s: GameState, trade: TradeProposal) {
  const a = s.players.find((p) => p.id === trade.proposerId)!;
  const b = s.players.find((p) => p.id === trade.partnerId)!;

  a.cash -= trade.proposerCash;
  b.cash += trade.proposerCash;
  b.cash -= trade.partnerCash;
  a.cash += trade.partnerCash;

  for (const idx of trade.proposerProperties) {
    a.properties = a.properties.filter((i) => i !== idx);
    b.properties.push(idx);
  }
  for (const idx of trade.partnerProperties) {
    b.properties = b.properties.filter((i) => i !== idx);
    a.properties.push(idx);
  }
  a.properties.sort((x, y) => x - y);
  b.properties.sort((x, y) => x - y);

  a.pardons -= trade.proposerPardons;
  b.pardons += trade.proposerPardons;
  b.pardons -= trade.partnerPardons;
  a.pardons += trade.partnerPardons;
}

function describeOffer(s: GameState, trade: TradeProposal): string {
  const a = s.players.find((p) => p.id === trade.proposerId);
  const b = s.players.find((p) => p.id === trade.partnerId);
  const parts = (cash: number, props: number[], pardons: number) => {
    const items: string[] = [];
    if (cash > 0) items.push(fmt(cash));
    for (const idx of props) items.push(BOARD_TILES[idx].name);
    if (pardons > 0) items.push(`${pardons} pardon${pardons > 1 ? "s" : ""}`);
    return items.length ? items.join(", ") : "nothing";
  };
  return `${a?.name} offers ${b?.name}: ${parts(
    trade.proposerCash,
    trade.proposerProperties,
    trade.proposerPardons,
  )} for ${parts(
    trade.partnerCash,
    trade.partnerProperties,
    trade.partnerPardons,
  )}`;
}

function proposeTrade(s: GameState, trade: TradeProposal, counterOf: number | null): GameState {
  if (s.phase === "gameOver") return s;
  if (!validateTrade(s, trade)) return s;

  if (counterOf != null) {
    const original = s.pendingTrades.find((t) => t.id === counterOf);
    // only the player who was asked may counter, and only on their own behalf
    if (!original || original.awaiting !== trade.proposerId) return s;
    s.pendingTrades = s.pendingTrades.filter((t) => t.id !== counterOf);
  } else {
    // a fresh offer replaces an older unanswered one between the same players
    s.pendingTrades = s.pendingTrades.filter(
      (t) =>
        !(
          t.proposal.proposerId === trade.proposerId &&
          t.proposal.partnerId === trade.partnerId
        ),
    );
  }

  s.pendingTrades.push({
    id: ++tradeSeq,
    proposal: trade,
    awaiting: trade.partnerId,
    counterOf,
  });
  log(s, describeOffer(s, trade), "info");
  return s;
}

function respondTrade(
  s: GameState,
  playerId: string,
  tradeId: number,
  accept: boolean,
): GameState {
  const pending = s.pendingTrades.find((t) => t.id === tradeId);
  // only the player the offer was sent to may accept, reject or counter it
  if (!pending || pending.awaiting !== playerId) return s;

  const responder = s.players.find((p) => p.id === playerId);
  const proposer = s.players.find((p) => p.id === pending.proposal.proposerId);
  s.pendingTrades = s.pendingTrades.filter((t) => t.id !== pending.id);

  if (accept) {
    if (!validateTrade(s, pending.proposal)) {
      log(s, "The trade is no longer valid and was cancelled.", "neutral");
      return s;
    }
    applyTrade(s, pending.proposal);
    log(
      s,
      `${responder?.name} accepted the trade with ${proposer?.name}.`,
      "good",
    );
  } else {
    log(s, `${responder?.name} declined the trade.`, "neutral");
  }
  return s;
}

// ---------------------------------------------------------------------------
// Initial state
// ---------------------------------------------------------------------------

export function createInitialState(
  players: PlayerState[],
  settings: RoomSettings,
): GameState {
  const seated = shuffle(players);
  const s: GameState = {
    players: structuredClone(seated),
    settings,
    map: CLASSIC_MAP,
    currentPlayerIndex: 0,
    dice: [0, 0],
    lastDiceSum: 0,
    doublesCount: 0,
    phase: "roll",
    pendingTileIndex: null,
    auction: null,
    debt: null,
    drawnCard: null,
    log: [],
    treasureTape: buildCardTape("treasure"),
    surpriseTape: buildCardTape("surprise"),
    treasureIndex: 0,
    surpriseIndex: 0,
    vacationPot: 0,
    winnerIds: null,
    turnCount: 1,
    hasRolled: false,
    lastMove: null,
    pendingTrades: [],
  };
  log(s, `Game started. Each player receives ${fmt(settings.startingCash)}.`, "info");
  log(s, `Turn order: ${seated.map((p) => p.name).join(" → ")}.`, "neutral");
  log(s, `Turn 1: ${seated[0].name}.`, "neutral");
  return s;
}
