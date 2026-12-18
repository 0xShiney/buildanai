import { BALANCE } from "../data/balance";
import { PLAN_ECONOMY, getPlan } from "../data/plans";
import { TUTORIAL_STEPS } from "../data/tutorial";
import { createDefaultPlans, GAME_STATE_VERSION } from "./state";
import { createCompetitorScores } from "./leaderboard";
import { EPSILON } from "./rng";
import type { GameState, GameEvent, TrainingRun } from "./types";

function addEvent(state: GameState, event: Omit<GameEvent, "id">): void {
  const full = { ...event, id: state.nextEventId } as GameEvent;
  state.nextEventId += 1;
  state.events.push(full);
}

/**
 * Bring an older save up to the current state version (pure). Milestone 1
 * saves get default plans, zero hype, a 50% split, and the rival labs.
 */
export function migrateGameState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== "object") return null;
  const input = raw as { version?: number };
  if (input.version === GAME_STATE_VERSION) return raw as GameState;
  if (input.version !== 1) return null;

  const s = structuredClone(raw) as unknown as GameState;

  s.version = GAME_STATE_VERSION;
  if (typeof s.hype !== "number") s.hype = 0;
  if (typeof s.trust !== "number") s.trust = BALANCE.hype.trustStart;
  if (typeof s.trainingShare !== "number") {
    s.trainingShare = BALANCE.split.defaultTrainingShare;
  }
  if (s.announcement === undefined) s.announcement = null;
  if (!s.disappointment) s.disappointment = { daysLeft: 0, churn: 0 };

  const defaults = createDefaultPlans();
  s.plans = {
    ...defaults,
    freeLimit: getPlan("free").defaultLimit,
    plusPrice: getPlan("plus").defaultPrice,
    proPrice: getPlan("pro").defaultPrice,
    apiInputPrice: PLAN_ECONOMY.api.defaultInputPrice,
    apiOutputPrice: PLAN_ECONOMY.api.defaultOutputPrice,
  };
  s.freeServingModelId = null;
  s.plansUnlocked =
    s.users + EPSILON >= PLAN_ECONOMY.plusUnlockUsers;
  s.leaderboardUnlocked = false;
  s.competitors = createCompetitorScores();

  const models = Array.isArray(s.models) ? s.models : [];
  s.models = models.map((model) => ({
    ...model,
    deprecated: model.deprecated ?? false,
  }));

  for (const run of [s.activeRun as TrainingRun | null, s.lastRun as TrainingRun | null]) {
    if (!run) continue;
    if (!run.kind) run.kind = "train";
    if (!Array.isArray(run.decisionKinds)) run.decisionKinds = [];
    if (!Array.isArray(run.decisionThresholds)) run.decisionThresholds = [];
  }

  const stats = s.stats;
  stats.releases =
    typeof stats.releases === "number"
      ? stats.releases
      : s.models.filter(
          (model) => model.status === "live" || model.status === "retired",
        ).length;
  stats.distillations =
    typeof stats.distillations === "number" ? stats.distillations : 0;
  stats.peakUsers =
    typeof stats.peakUsers === "number"
      ? stats.peakUsers
      : Math.floor(s.users);
  stats.apiUnlocked =
    typeof stats.apiUnlocked === "boolean" ? stats.apiUnlocked : false;
  stats.disappointments =
    typeof stats.disappointments === "number" ? stats.disappointments : 0;

  s.tutorial.completed = s.tutorial.completed.filter((id) =>
    TUTORIAL_STEPS.some((step) => step.id === id),
  );

  s.events = Array.isArray(s.events) ? s.events : [];
  if (!s.events.some((event) => event.type === "competitor_release")) {
    addEvent(s, { type: "competitor_release", day: s.day + 1 });
  }
  if (!s.events.some((event) => event.type === "competitor_drift")) {
    addEvent(s, {
      type: "competitor_drift",
      day: s.day + BALANCE.leaderboard.driftEveryDays,
    });
  }
  s.events.sort((a, b) => a.day - b.day || a.id - b.id);
  s.nextEventId = Math.max(
    s.nextEventId ?? 1,
    ...s.events.map((event) => event.id + 1),
    1,
  );

  return s;
}
