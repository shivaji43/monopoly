# 🎩 Monopoly — World Tour

A Richup-style Monopoly board game built with **Next.js (App Router) + TypeScript + Tailwind**.

## Play modes

| URL | Mode |
| --- | --- |
| `/` | Create or join a private online room |
| `/room/<code>` | A room (e.g. `/room/a7epns`) — share this link with friends |
| `/play` | Local pass-and-play with bots (no server needed) |

### Online rooms

Online play is served by a separate backend: a Cloudflare Worker with one **Durable Object**
per room, reachable over a persistent WebSocket. See [`monopoly-backend`](https://github.com/shivaji43/monopoly-backend).

1. Open `/`, enter your name, press **Create a room**.
2. Share the link `https://<your-host>/room/<code>` with friends.
3. Each friend opens the link, enters a name and joins.
4. The **first player (host)** can:
   - toggle optional rules and starting cash,
   - press **Start Game**.
5. Everyone else sees the board live over the WebSocket and can only act on their own turn.

The backend is authoritative: dice are rolled there with a cryptographic RNG, and every action is
validated there (turn ownership, affordability, trade ownership, auctions, …). The browser sends
intent only — it never computes money, dice, or whose turn it is.

Turn order is shuffled when the host starts the game. A 90-second turn clock runs **in the Durable
Object as an alarm**, so an idle turn ends even if every client disconnects. The browser only
renders a countdown.

Reconnects are automatic: the client stores a private `pid` in `localStorage`, resumes its seat on
reconnect, and backs off 1s → 15s between attempts. In the lobby a dropped player keeps their seat
for 3 minutes (with a countdown for everyone), and the others can grant one extra minute late in
the window before the seat is released.

#### Configuration

```bash
cp .env.example .env.local   # then edit the URLs
```

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Worker base URL, e.g. `https://monopoly-backend.you.workers.dev` |
| `NEXT_PUBLIC_WS_URL` | Same host, `wss://` scheme |

The Worker only accepts WebSocket upgrades from origins listed in its `ALLOWED_ORIGINS`, so add
your deployed frontend URL there and redeploy the backend.

### Trades

- Any player can propose a trade at any time — no need to wait for a turn.
- Only the player an offer is addressed to can **accept**, **reject** or **counter** it; a
  counter flips the roles, so the original proposer becomes the only one who can answer it.
  The server enforces this, so nobody can answer on someone else's behalf.
- Offers are listed under **🔁 Trades** (right column on desktop, below the board on phones).
  Close the popup with ✕ to decide later — the offer stays in the list until you answer it.
- An offer disappears on its own once it can no longer be honoured — for example when a city
  in the deal is sold or mortgaged, or the cash promised was spent.

> Bots only exist in local pass-and-play (`/play`). Online rooms are humans only.

## Local development

The frontend and the backend are separate projects and run side by side:

```bash
# terminal 1 — game server
cd monopoly-backend
pnpm install
pnpm wrangler d1 migrations apply monopoly --local
pnpm dev                     # http://localhost:8787

# terminal 2 — frontend
pnpm install
pnpm dev                     # http://localhost:3000
```

`.env.local` already points at `http://localhost:8787`. `http://localhost:3000` is in the
backend's `ALLOWED_ORIGINS` by default.

Useful checks:

```bash
pnpm lint
pnpm build
```

## Deploying

The frontend is now a normal static/serverless app — it holds no game state, so it can be hosted
anywhere (Vercel, Netlify, Cloudflare Pages, a VPS…).

1. Deploy the backend (`monopoly-backend`): `pnpm wrangler deploy` there.
2. Set `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL` in this app's hosting settings to the Worker
   URLs (`https://…` and `wss://…`).
3. Add this app's public origin to the backend's `ALLOWED_ORIGINS` and redeploy the backend.

### Docker

```bash
docker build -t monopoly .
docker run -p 3000:3000 -e NEXT_PUBLIC_API_URL=https://… -e NEXT_PUBLIC_WS_URL=wss://… monopoly
```

`NEXT_PUBLIC_*` values are inlined at build time, so pass them as build arguments if you build the
image yourself.

## Project structure

```
app/
  page.tsx                 landing (create / join room)
  room/[code]/             room page: join form → lobby → game
  play/                    local hot-seat game (with bots)
components/                board, console, sidebar, modals
lib/config.ts              API / WebSocket base URLs
lib/gameSocket.ts          reconnecting WebSocket client (pid, ping, backoff)
lib/useOnlineGame.ts       room hook: { state, online, send, error, status }
lib/wire.ts                server ⇄ client shapes and action translation
lib/engine.ts              pure reducer (used by local /play only)
lib/types.ts               shared domain types
```
