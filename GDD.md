# Build An AI — Game Design Doc v4

> This document is the **single source of truth**. Every agreed idea lives here so context is never lost between sessions or AI agents. Numbers in this doc are *starting balance*, not final truth; all numbers live in `src/data/`, all formulas live in `src/game/`.

## 0. How to use this document (for AI agents)

- Store this document as `GDD.md` in the repo root. `agents.md` / `AGENTS.md` only needs one paragraph: "Read `GDD.md` first. Work only on the active milestone. Do not build systems beyond the active milestone, but do not block the architecture (see Architecture Hooks)."
- The active milestone is defined in a separate milestone prompt (the M1 prompt is a separate document). This GDD defines the *whole game*; the milestone prompt defines *what gets built now*.
- If the GDD and the milestone prompt conflict on M1 scope, the milestone prompt wins.
- Every design change gets written back into this document (changelog at the bottom). Never leave design decisions in chat.

## 1. Pitch

A tycoon sim about running an AI lab. You start with one GPU rack and end up competing against giant labs on a world map.

**Core loop:** collect data → train model → release → gain users → earn money → upgrade compute → train a bigger model.

**Core tension:** your GPUs are one pool, split between **training** (the future) and **inference** (money now). This is the heart of the game and must always be visible in the UI (utilization bar).

**Design pillars:**
1. **One GPU pool.** Every big decision reduces to "what is my compute for".
2. **Hype must be paid for.** You can announce big, but under-delivering is expensive.
3. **Marketed score ≠ real quality.** Benchmarks can be gamed, but the debt is paid through incidents.
4. **Features appear when needed.** Trigger-based tutorial; locked menus are hidden, not padlocked.
5. **A decision every 60 seconds.** If the player waits more than 60 seconds with nothing to decide, the numbers are wrong.

## 2. Language

- The game's **default language is English**: concise, plain, lightly casual, no corporate stiffness. Technical terms stay technical (GPU, training, inference, benchmark, compute, latency).
- All UI copy lives in `src/i18n/en.ts` (flat keys); `id.ts` (Indonesian) is a later locale. Components never hardcode strings.
- Design docs (this GDD, milestone prompts) are written in English, same as the game.

## 3. Onboarding (target < 90 seconds)

1. **Company name.** Text input + Roll button. Generator: prefix + suffix ("Nusa Labs", "Kernel Mind", "Teduh AI"); either half can be locked before rerolling.
2. **Logo.** Roll or assemble: shape (square, circle, hexagon) + Phosphor icon + one accent color. No upload in v1. The accent color becomes the accent color of the entire game UI.
3. **Continent.** Click directly on the map; the map zooms to that continent.
4. **HQ city.** City pins + comparison panel, then confirm.
5. **Founder background** (optional): Researcher (+10% training), Engineer (+10% GPU efficiency), Hustler (+10% user growth, +10% funding valuation).

### Cities and trade-offs

Numbers are for balancing, not real data. Scale 1–5.

| Continent | City | Talent | Cheap power | Market | Perk |
|---|---|---|---|---|---|
| Asia | Jakarta | 2 | 3 | 4 | Fast user growth |
| Asia | Singapura | 3 | 1 | 4 | Good Asia latency, expensive land |
| Asia | Shenzhen | 4 | 4 | 4 | Cheap hardware, top chips hit by export control |
| Asia | Bangalore | 4 | 3 | 4 | Cheap engineer salaries |
| Asia | Tokyo | 4 | 2 | 4 | Loyal enterprise |
| North America | San Francisco | 5 | 2 | 5 | Big funding, brutal salaries |
| North America | Toronto | 4 | 4 | 3 | Research bonus |
| South America | São Paulo | 3 | 3 | 4 | Few local rivals |
| Europe | London | 5 | 2 | 4 | Research talent |
| Europe | Paris | 4 | 4 | 3 | Clean grid, government grants |
| Middle East | Dubai | 2 | 4 | 3 | Rich investors, expensive cooling |
| Africa | Nairobi | 2 | 3 | 3 | Early mover |
| Oceania | Sydney | 3 | 2 | 3 | Stable |

City effects: `powerTariff` and `ambientTemp` affect cost + heat, `market` affects userCap, `talent` affects the staff candidate pool and salaries.

## 4. Tutorial: let it flow

The rule: **a feature appears when the player needs it**, never explained up front. One spotlight, one sentence, one action. Always skippable. Persisted.

| Trigger | Unlocks | Copy (en) |
|---|---|---|
| First entry | HQ rack | "Install your first GPU." |
| GPU on | Data | "Models need food. Grab a dataset." |
| Data ready | Training | "Start training." |
| Model done | Release | "Release free first, find users." |
| GPU load > 80% | Allocation slider | "Inference is fighting training." |
| 1,000 users | Plus pricing | "Time to charge money." |
| Temp > 80°C | Cooling | "Your rack is overheating." |
| Cash covers salaries | Hiring | "You can't do this alone." |
| Competitor releases | Leaderboard | "Someone just passed you." |
| Bad region latency | Second data center | "Users there are waiting too long." |
| Runway < 30 days | (HUD warning) | "Cash is thin. Don't burn out." |
| First release succeeds | Announcements | "Big momentum. Announce the next model." |
| First incident | Trust + Safety | "Your model messed up. User trust is dropping." |
| Serving cost grows | Distillation | "Old models can get a lightweight version." |
| First funding offer | Funding | "An investor is offering. Read the terms carefully." |

Locked menus are **hidden**, not padlocked.

## 5. Data center

**Components:** rack slots, GPUs, power (kW), cooling, network, storage.

- **GPU tiers** (fictional names): T1 ex-gaming → T2 workstation → T3 datacenter → T4 rack cluster → T5 custom chip.
- **Cooling:** fan → CRAC → direct liquid → immersion. Better cooling = lower PUE (lower power bill) and lower heat coefficient `k`.
- **Heat:** `temp = ambient + totalKW × k`. Above 80°C throttle (compute × 0.6); above 95°C the rack shuts down until load or cooling changes.
- **Power:** exceeding capacity trips the breaker; all jobs stop until load is removed and the breaker is flipped back on. Every GPU has an on/off toggle.
- **Network:** weak interconnect makes many GPUs ineffective during training (`networkEfficiency` drops when GPUs per rack > 4 without a network upgrade).
- **Build vs rent:** before the second DC, the player can **rent cloud compute**: ~3× the per-compute-day cost of owned hardware, cancel anytime, slight latency penalty. Owned DC = capex, cheap marginal. The classic opex vs capex decision.

**Core formulas:**

- `compute = gpuCount × gpuPerf × networkEfficiency × throttle`
- `trainingSpeed = compute × trainingShare × staffBonus`
- `inferenceCapacity = compute × (1 − trainingShare) / modelWeight`
- `powerCost = gpuPower × PUE × cityTariff`

If demand > capacity: latency rises → rating drops → churn.

## 6. Data and training

**Data sources:** web crawl (plenty, dirty, lawsuit risk), licensed (expensive, clean), opt-in user data (free, trust drops if forced), synthetic (costs compute), coding/math sets (specialization boost).

**Data flywheel (explicit in the UI):** opt-in users generate data quality for the next training run. `flywheelBonus = min(15, MAU / 1000)`. Show it as a "flywheel momentum" meter so the player *feels* the moat.

**Training run:**

1. Pre-run summary card: dataset, projected score, ETA in game days, projected electricity cost. No blind waits.
2. Choose size (Nano, Small, Medium, Large, Frontier), data mix, focus (chat, code, reasoning, vision).
3. Live loss curve.
4. Mid-run decisions: loss spike (rollback or push?), dirty data discovered, GPU dies, early stop? Bonus: **a rival releases a better model mid-run** → choose to scrap, pivot the data mix, or finish.
5. Post-training: choose the safety vs capability split.
6. **Red team eval (optional, pre-release):** pay compute to reveal `trueCapability` and reduce the gap. Skipping means releasing blind.
7. Eval: benchmark score per category, then choose **closed weights** (margin) or **open weights** (hype, developers, but competitors can fork).

The benchmark reveal is a dramatic moment: scores count up one by one, leaderboard positions shift.

## 7. Hype vs Delivery

**Hype** stat (0–100), decays ~3/day. **Trust** stat (0–100), starts at 50.

**Hype:**
- Sources: teaser announcement (+15), demo day (+20), release (+10 to +30 depending on score vs expectation), top-3 benchmark (+10), open weights (+10), price drop (+5).
- Effect: `growthMultiplier = 0.5 + hype / 100`.
- **Announce early:** pick a target (model size + promised date). Release on time with a qualifying score → hype bonus. Late or short → **disappointment**: hype resets to 0, trust −15, +20% churn for 7 days.
- **Hype bubble:** hype > 80 gives extra growth, but the next disappointment doubles its penalty.

**Trust:**
- Drops: incidents (jailbreak −10, severe hallucination −10, data lawsuit −15, outage −5 per hour, deprecation anger −5), forced opt-in data collection.
- Gains: safety staff, transparent postmortems (+5), open weights (+10 once), consistent uptime, regulatory compliance.
- Effects: churn modifier, **Enterprise requires trust ≥ 70**, regulators stay calmer.

## 8. Benchmark vs true capability

Every model has two numbers:
- `benchmarkScore`: the marketed number, drives the leaderboard, hype, and users.
- `trueCapability`: hidden, drives incident rate and long-term retention.

`gap = benchmarkScore − trueCapability`. Researchers with the "benchmark hacker" trait widen the gap. Gap effects: incident probability ∝ gap; retention drops after ~30 days as users "notice". Red team eval (section 6) reveals and shrinks the gap.

This makes Safety staff real gameplay, not a passive stat.

## 9. Release and model lifecycle

- One "flagship" live model at a time, but **old models can still be served** and they eat compute.
- **Distillation:** turn a released model into a mini variant: 10% of the original training cost, `inferenceWeight ÷ 4`, score −20%. The main strategy for serving the Free tier cheaply.
- **Deprecation:** retire an old model → saves compute, but trust −5 and a one-time 5% user churn. A small, annoying decision, exactly like reality.
- **User migration:** releasing a new flagship carries users over, applies the new cap, with a −10% dip in the first 2 days for drama.

## 10. Plans and pricing

| Plan | Player sets | Effect |
|---|---|---|
| Free | message limit | Growth engine, eats compute, distillation candidate |
| Plus | price, limit | Price sensitive |
| Pro | price, limit, top model access | Power users, compute hungry |
| Business | price per seat | Needs sales, low churn |
| API | price per 1M input/output tokens | Needs reliability and dev rel |
| Enterprise | contracts (late game) | Negotiation, private deploy, requires trust ≥ 70 |

Every plan shows **live margin**: revenue minus compute cost. Cheap pricing can win volume and still lose money.

## 11. Staff

Researcher (model quality), ML engineer (training speed), Data engineer (data quality), Infra/SRE (uptime, thermal), Sales (Business/Enterprise), Marketing (growth), Safety (prevents incidents, shrinks gap).

Candidates have traits ("great but poachable", "benchmark hacker", "open source veteran"). Competitors can poach your staff; counter with salary, equity, or mission.

## 12. Funding and equity

- Rounds: pre-seed → seed → A → B → IPO. Each offer: cash, equity %, **KPIs** (user growth / revenue / benchmark score), deadline.
- KPIs conflict with cashflow needs: the player must choose which promise to keep. Equity dilution is visible (your percentage drops each round, shown in the funding HUD).
- Missing KPIs → **board trust** drops → the next round is a down round (less money, more equity).
- **Board coup** (late game, board trust < 30): a negotiation event chain. Step aside temporarily, promise targets, or fight. Players who experience it never forget it.

## 13. Competitors

Modeled on real company strategies:

| Lab | Playstyle in game |
|---|---|
| OpenAI | Massive consumer, free tier and ads, compute hungry |
| Anthropic | Enterprise focus, API, coding, safety |
| Google DeepMind | Unlimited cash, own chips, distribution |
| xAI (SpaceX division) | Builds clusters fast, distributes via X |
| Mistral | Open weights + European enterprise |
| Cohere | Enterprise only, private deployment |
| DeepSeek | Efficient, dirt cheap, open weights, starts price wars |

They release models, cut prices, open data centers, poach staff, and appear in the news feed. **Every rival action must be counterable** with a decision: match the price, differentiate, or sprint to another segment. A rival that cannot be answered is just wallpaper.

**Real names:** keep them in one file `competitors.ts` with swappable names + logos for parody versions ("ClosedAI", "Mistrail", "DeepSeas"). If the game is published, parody is safer for trademark. Their scores and numbers in game are fictional.

## 14. World map

Layer toggles: **HQ** · **Data centers** · **Users** (usage and latency heatmap) · **Rivals**. Click a region to buy a data center, see power tariffs, climate, regulations.

## 15. World events

Chip shortage, export controls, heat waves, data lawsuits, outages (choose which tier to sacrifice: Free or API), investors offering funding, a rival's big open-source release, acquisition offers (soft-lose: cash in, game becomes a sandbox, but your ending is not the best one), board coup, **nuclear PPA** (endgame: $2M, unlocks cheap regional power, 90-day build, the progression "wonder").

## 16. Progression and endings

Garage lab → Startup → Scale-up → Frontier lab → IPO.

Endings, more than one:
- **Smartest:** highest benchmark score in the world.
- **Most profitable:** best revenue and margin.
- **Most trusted:** trust and enterprise penetration.
- **"Safe":** acquired. Not a total loss, but not the best.

Fail state: bankruptcy twice (one bridge loan first) = game over.

## 17. UI

- Layout: full map in the center, top bar (logo, cash, **runway**, burn/month, compute, **inference utilization bar**, users, hype, date), icon rail on the left, details in a right-side `Sheet`. Mobile: bottom nav + `Drawer`.
- Flat, dark canvas, one accent color (the player's brand color), 1px borders, no gradients/glow. IBM Plex Sans + IBM Plex Mono for numbers.
- Time: 1 game day = 2 seconds, pause, 2×, 4×. Space bar = pause. Pauses when the tab is hidden.
- Runway = days until cash runs out at current net/day, red below 30.
- All copy from `src/i18n/en.ts`; English by default, Indonesian locale later.

## 18. Technical

- Next.js (App Router), TypeScript strict, Tailwind, **shadcn/ui** (Sheet, Drawer, Dialog, Tabs, Slider, Progress, Table, Popover, Tooltip, Sonner, Chart)
- Icons: `@phosphor-icons/react`; brand logos: `thesvg` / `@thesvg/react`
- Map: `d3-geo` + `topojson-client` + `world-atlas`, SVG rendering
- State: Zustand + `persist` (localStorage, versioned, save migrations)
- Simulation: pure TypeScript `tick(state) → state`. **1 tick = 1 game day.** Date-keyed event queue inside state, never `setTimeout`. Seeded RNG in state (seed + counter) so saves replay deterministically. Speed controls only change ticks per second.

```
src/
  game/     # engine, formulas, events. No React imports
  data/     # cities, gpus, plans, competitors, tutorial, balance. ALL numbers here
  i18n/     # en.ts (default), id.ts later. ALL UI copy here
  store/
  components/{map,datacenter,training,pricing,staff,tutorial,ui}
  app/
```

**Architecture hooks (do not block, do not build early):**
- `state.models` = an array (distillation, multiple live models).
- Funding = a list of offer objects with status (KPIs, equity).
- Pure `tick` + event queue = where all world events and rival actions plug in.
- Trust, hype, board trust = state fields from day one (values 0 in M1).
- All copy in `src/i18n/` from day one (Indonesian locale drops in later).

## 19. Build order

1. **M1:** onboarding, map, one rack, training, free release, simple funding, runway + utilization bar. Must already be fun here; first benchmark reveal ≤ 5 minutes.
2. **M2:** Plus/Pro/API, allocation slider, heat and breaker (if not yet), **hype vs delivery, distillation, benchmark leaderboard reveal**.
3. **M3:** staff, rivals, full leaderboard, second data center, **trust + incidents, red team eval, data flywheel, cloud rental**.
4. **M4:** Business/Enterprise, world events, funding KPIs + board coup, nuclear PPA, IPO, balancing, **Indonesian locale**.

## Changelog

- **v5 (M5 — polish + systems depth):** The owner-supplied v5 document text was not available in this workspace; this file keeps the v4 text above and records the M5 design decisions here.
  - **Heatmap:** the Users map layer is a flat, deterministic density grid of brand-colored rounded squares with 5 discrete opacity bands (no gradients or blur). Radius grows with √(users / 8,000); ~4° cells; seeded `randomAt` noise. `UsersHeatmap.tsx` replaces the old user dots; render order stays countries → heatmap → pins → HQ.
  - **Perceived time (display only):** `formatGameDate(day, locale)` renders game day 1 as Jan 2027, 30-day months, 12 months/year, localized month abbreviations. Every player-facing date uses it (the HUD date label is "Date"/"Tanggal", not "Day"); raw day numbers stay in engine/saves/tests. HUD users/cash/revenue/net tween ~300 ms ease-out via `useTweenedNumber` and snap when `prefers-reduced-motion` is set.
  - **Event priorities:** Critical events (training decisions, benchmark reveal, incidents, board coup, ending, goal summary) stay blocking modals. Actionable events (funding offers, Enterprise prospects, poach attempts, world events, acquisition offers, opportunity emails) never pause; they arrive as inbox threads with a 10-day deadline that runs in game time. Rivals, releases, and milestones stay info-only in the news feed. Inbox shows at most 3 unread actionable threads; a 4th waits queued behind the badge and is promoted when a slot frees (never lost). World events: 20-day minimum gap, 20–45 day random spacing, one active at a time. Rival actions: one global 7-day cooldown.
  - **Inbox and domain:** the company domain is derived from the name's first distinctive word (`"Saint Systems"` → `saint.ai`, fallback `<name>-ai.ai`) and shown in onboarding, HQ, and thread addresses. Addresses: `contact@` (investors, prospects), `press@` (journalists), `digest@`, `hello@` (fan mail), `deals@` (opportunities), plus seeded investor personas. Investors negotiate inside the thread: Accept, Negotiate (one round: +10% cash, +2% equity ask, 30% walk-away), Decline. KPI reminders, board warnings, and down-round notices are follow-up emails in the same thread. A monthly digest (every 30 days) summarizes users, revenue, cash, incidents, best score, and a rival highlight. Fan/hate mail (1–2/month) starts above 2,000 users and is pure flavor. After an offer expires (or the investor walks away), the same round waits `FUNDING.offerCooldownDays` (10 days) before the next offer email, so a declined or missed round does not re-send the next day.
  - **Opportunities (flavor + effects):** one open at a time, ≥15 days apart, from 1,000 users. University partnership: −$5,000, +0.5 RP/day for 60 days. Journalist interview: +10 hype, 15% chance of a mangled quote (−5 trust). Conference: −$2,000, +15 hype and resets the demo-day cooldown. All expire after 10 days.
  - **Per-DC racks and modes:** HQ keeps 4 slots / 4.0 kW max; bought DCs get 6 slots / 4.0 kW (upgradable to 8.0 kW, cf. `REGION_ECONOMY.dcRack`). Every rack action takes an optional `dcId` (`"hq"` or region id). Each rack has a mode: Auto follows the global training share, Training sends 100% to training, Inference sends 100% to serving. Cloud compute always follows Auto. Rack state carries the mode; unmigrated saves default to Auto.
  - **Research tree (`src/data/research.ts`):** fresh games start at p0 (100k parameters) and earn RP from training completion (`tier.work / 5`: 6/30/120/300/600), +1 RP/day per Researcher, +20 for a top-3 benchmark release, +10 per red-team eval. Parameter spine p0–p8 (costs 0/10/25/60/150/400/1,000/2,500/6,000) unlocks Small (p3), Medium (p5), Large (p6), Frontier (p8, needs Frontier Architecture). Score multiplier `clamp(0.8 + 0.2 × log10(params / 100k) / 6, 0.8, 1.2)` → 0.8 at 100k, ~1.033 at 1T. Model tech: Tokenization (+3 score), Fast Attention (+10% training speed), Context 32k (+20% API customers), Context 128k (+15% Enterprise value), FP8 (−20% inference weight), Synthetic Filter (+15 quality on synthetic data), RLVR (+5 reasoning), Distillation Efficiency (cost 6% not 10%), MoE, Frontier Architecture. Infrastructure: Liquid Cooling (k 12), Immersion (k 8, PUE 1.1), Interconnect (removes >4-GPU penalty), Power Capping (−15% kW), Custom Silicon (needs active nuclear PPA, unlocks T5 purchase). T5 purchase now requires Custom Silicon (`canBuyGpuTier`); model tiers unlock via research, not by releasing the previous tier. The Research panel unlocks after the first completed training run.
  - **Migration v5:** v1–v4 saves load. Research gets retroactive RP (`Σ model work / 5 + researchers × day`, floored) and auto-unlocks the parameter chain up to the best released tier. Existing HQ/DC racks become DC racks in Auto mode. Pending funding, prospect, poach, world-event, and acquisition modals become actionable inbox threads with deadlines; new `inbox_check` and `opportunity_check` events are queued. Domain, checkout mode, demo cooldown, and opportunity timers get defaults. Research is initialized before stage recomputation so metrics never read missing research.
  - **Balance changes:** the parameter multiplier lowers early scores (first nano release ≈ 20 instead of 25), which lowers early hype; M4/M5 bots now deprecate retired models (they would otherwise accumulate serving drain) and M4 T5 purchase respects Custom Silicon. JSON-based formulas are unchanged otherwise.
  - **Docs and layout:** `AGENTS.md` has the required paragraph above the Next.js-managed blocks. `README.md` is a real project README. Screenshots live in `docs/screens/` (moved from `screens/`).
- **v4:** game default language switched to English (concise, lightly casual); UI copy lives in `src/i18n/en.ts`; Indonesian `id.ts` becomes the later locale (M4); all tutorial copy translated to English.
- **v3:** documents switched to English; game default language locked to casual Indonesian with an i18n dictionary (`src/i18n/id.ts`), flat keys, no hardcoded strings; `en.ts` as a later locale; English locale scheduled for M4.
- **v2:** added hype vs delivery, trust, benchmark vs true capability, red team eval, distillation, deprecation, user migration, data flywheel, build vs rent, funding KPIs + board trust + board coup, nuclear PPA, acquisition soft-lose, runway + utilization bar in HUD, engine rules (fixed timestep, event queue, seeded RNG), architecture hooks, new tutorial triggers.
- **v1:** original document.
