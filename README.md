# Build An AI

A tycoon sim about running an AI lab. Start with one GPU rack in a garage, collect data, train models, release them, win users, pay the power bill, and try to reach a frontier lab and an IPO before the big labs (or your own board) eat you. Your GPUs are one pool shared between training and serving, money buys compute, and research points buy the knowledge to climb from 100k parameters to frontier architecture. Events arrive as email in your company inbox — funding offers, enterprise prospects, world events, opportunities — and never freeze the clock unless they truly must.

![HUD, inbox, and world map](docs/screens/m5-desktop.png)

Inbox threads carry their actions, like this one-round investor negotiation:

![Inbox thread](docs/screens/m5-inbox.png)

It also plays at 375px:

![Mobile inbox](docs/screens/m5-mobile.png)

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # engine unit and playthrough tests
```

Other scripts: `npm run build`, `npm start`, `npm run lint`, `npm run typecheck`.

## Tech stack

- Next.js (App Router) + React + TypeScript strict
- Tailwind CSS + shadcn/ui, IBM Plex Sans / Mono, Phosphor icons
- Zustand with versioned `persist` saves and migrations (v1 → v5)
- d3-geo + topojson on an SVG world map with a density heatmap
- Pure TypeScript engine (`tick(state) → state`, seeded RNG, date-keyed event queue); no backend

Design source of truth: [GDD.md](GDD.md).
