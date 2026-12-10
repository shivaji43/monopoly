# 🎩 Monopoly — World Tour

A Richup-style Monopoly board game built with **Next.js (App Router) + TypeScript + Tailwind**.

## Play modes

| URL | Mode |
| --- | --- |
| `/` | Create or join a private online room |
| `/room/<code>` | A room (e.g. `/room/a7epns`) — share this link with friends |
| `/play` | Local pass-and-play with bots (no server needed) |

### Online rooms

1. Open `/`, enter your name, press **Create a room**.
2. Share the link `https://<your-host>/room/<code>` with friends.
3. Each friend opens the link, enters a name and joins.
4. The **first player (host)** can:
   - toggle optional rules and starting cash,
   - add bots,
   - press **Start Game**.
5. Everyone else sees the board live (Server-Sent Events) and can only act on their own turn.

The server is authoritative: dice are rolled on the server, and every action is validated there
(turn ownership, trade ownership, auctions, …).

Turn order is shuffled when the host starts the game. If a player's 3-minute turn clock
runs out, the turn ends automatically and play passes to the next player (no manual pause needed).

### Trades

- Any player can propose a trade at any time — no need to wait for a turn.
- Only the player an offer is addressed to can **accept**, **reject** or **counter** it; a
  counter flips the roles, so the original proposer becomes the only one who can answer it.
  The server enforces this, so nobody can answer on someone else's behalf.
- Offers are listed under **🔁 Trades** (right column on desktop, below the board on phones).
  Close the popup with ✕ to decide later — the offer stays in the list until you answer it.
- Bots answer offers automatically (they accept when they receive at least as much value as
  they give away).
- An offer disappears on its own once it can no longer be honoured — for example when a city
  in the deal is sold or mortgaged, or the cash promised was spent.

## Local development

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

## Deploying

Rooms live in the server process memory, so the app must run as **one long-lived Node server**
(with sticky sessions / a single instance). Serverless platforms that spin up isolated lambda
instances per request (e.g. Vercel's default) will not keep rooms in sync.

Recommended hosts: **Railway, Render, Fly.io, a VPS, or any Docker host**.

### Docker

```bash
docker build -t monopoly .
docker run -p 3000:3000 monopoly
```

### Railway / Render / Fly

- Build command: `pnpm install --frozen-lockfile && pnpm build`
- Start command: `pnpm start`
- Instance count: **1** (scale up only with sticky sessions and shared storage)
- Rooms expire automatically 6 hours after the last activity.

Then send your friends `https://<host>/room/<code>`.

## Project structure

```
app/
  page.tsx                 landing (create / join room)
  room/[code]/             room page: join form → lobby → game
  play/                    local hot-seat game
  api/rooms/               room REST + SSE endpoints
components/                board, console, sidebar, modals
lib/engine.ts              pure, deterministic game reducer
lib/rooms.ts               server-side room store, bot loop, validation
lib/types.ts               shared domain types
```
