"use client";

import { AIRPORT_RENTS, COUNTRIES } from "@/lib/board";
import { ownerOf } from "@/lib/engine";
import type { GameState } from "@/lib/types";
import { fmt } from "@/lib/utils";
import Modal from "./Modal";

const TYPE_LABEL: Record<string, string> = {
  city: "City",
  airport: "Airport",
  company: "Company",
  treasure: "Treasure",
  surprise: "Surprise",
  tax: "Tax",
  start: "Corner",
  jail: "Corner",
  gotoJail: "Corner",
  vacation: "Corner",
};

function Row({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={
        highlight
          ? "flex items-center justify-between rounded bg-emerald-500/10 px-2 py-1"
          : "flex items-center justify-between px-2 py-1"
      }
    >
      <span className="text-slate-400">{label}</span>
      <span className={highlight ? "font-bold text-emerald-300" : "font-semibold"}>
        {value}
      </span>
    </div>
  );
}

export default function TileInfoModal({
  game,
  tileIndex,
  onClose,
}: {
  game: GameState;
  tileIndex: number;
  onClose: () => void;
}) {
  const tile = game.map.tiles[tileIndex];
  const owner = ownerOf(game, tileIndex);
  const buildings = owner ? (owner.buildings[tileIndex] ?? 0) : 0;
  const mortgaged = owner ? owner.mortgaged.includes(tileIndex) : false;
  const country =
    tile.country && tile.country in COUNTRIES
      ? COUNTRIES[tile.country as keyof typeof COUNTRIES]
      : null;

  return (
    <Modal title={`${tile.flag ?? "📍"} ${tile.name}`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between rounded-lg bg-slate-800 px-3 py-2 text-sm">
          <span className="text-slate-300">
            {country ? `${country.name} · ${TYPE_LABEL[tile.type]}` : TYPE_LABEL[tile.type]}
          </span>
          <span
            className="rounded-full px-2 py-0.5 text-[11px] font-bold"
            style={{
              background: owner ? owner.color : "rgba(148,163,184,0.2)",
              color: owner ? "#0f172a" : "#cbd5e1",
            }}
          >
            {owner ? `${owner.avatar} ${owner.name}` : "Unowned"}
          </span>
        </div>

        {(tile.type === "city" ||
          tile.type === "airport" ||
          tile.type === "company") && (
          <>
            <div className="rounded-lg bg-slate-800/60 py-1">
              <Row label="Price" value={fmt(tile.price ?? 0)} />
              {tile.buildCost != null && (
                <Row label="Build cost" value={fmt(tile.buildCost)} />
              )}
              <Row label="Mortgage value" value={fmt(tile.mortgageValue ?? 0)} />
              {mortgaged && (
                <Row
                  label="Unmortgage cost"
                  value={fmt(Math.round((tile.mortgageValue ?? 0) * 1.1))}
                />
              )}
              {buildings > 0 && (
                <Row
                  label="Buildings"
                  value={buildings === 5 ? "Hotel" : `${buildings} house${buildings > 1 ? "s" : ""}`}
                  highlight
                />
              )}
            </div>

            {tile.rent && (
              <div>
                <div className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                  Rent
                </div>
                <div className="rounded-lg bg-slate-800/60 py-1 text-sm">
                  <Row label="Base rent" value={fmt(tile.rent.base)} highlight={buildings === 0} />
                  <Row
                    label="Full set (x2)"
                    value={fmt(tile.rent.fullSet)}
                    highlight={buildings === 0 && owner != null}
                  />
                  <Row label="1 house" value={fmt(tile.rent.houses[0])} highlight={buildings === 1} />
                  <Row label="2 houses" value={fmt(tile.rent.houses[1])} highlight={buildings === 2} />
                  <Row label="3 houses" value={fmt(tile.rent.houses[2])} highlight={buildings === 3} />
                  <Row label="4 houses" value={fmt(tile.rent.houses[3])} highlight={buildings === 4} />
                  <Row label="Hotel" value={fmt(tile.rent.houses[4])} highlight={buildings === 5} />
                </div>
              </div>
            )}

            {tile.type === "airport" && (
              <div>
                <div className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                  Rent by airports owned
                </div>
                <div className="rounded-lg bg-slate-800/60 py-1 text-sm">
                  {AIRPORT_RENTS.map((rent, i) => (
                    <Row key={i} label={`${i + 1} airport${i > 0 ? "s" : ""}`} value={fmt(rent)} />
                  ))}
                </div>
              </div>
            )}

            {tile.type === "company" && (
              <div>
                <div className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                  Rent by dice roll
                </div>
                <div className="rounded-lg bg-slate-800/60 py-1 text-sm">
                  <Row label="1 company" value="4 × dice" />
                  <Row label="Both companies" value="10 × dice" />
                </div>
              </div>
            )}
          </>
        )}

        {tile.type === "tax" && (
          <div className="rounded-lg bg-slate-800/60 py-1 text-sm">
            <Row
              label="Amount"
              value={tile.taxKind === "income" ? "10% of net worth" : "$75 flat"}
            />
          </div>
        )}

        {tile.type === "start" && (
          <p className="rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
            Collect $200 for passing Start, $300 for landing on it.
          </p>
        )}
        {tile.type === "jail" && (
          <p className="rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
            Just visiting — no penalty. Prisoners stay up to 3 turns.
          </p>
        )}
        {tile.type === "gotoJail" && (
          <p className="rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
            Move directly to Prison without passing Start.
          </p>
        )}
        {tile.type === "vacation" && (
          <p className="rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
            Skip your next turn.
            {game.settings.vacationCash &&
              ` Collects the vacation pot (${fmt(game.vacationPot)}).`}
          </p>
        )}
        {(tile.type === "treasure" || tile.type === "surprise") && (
          <p className="rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
            Draw a {tile.type} card and follow its instructions.
          </p>
        )}
      </div>
    </Modal>
  );
}
