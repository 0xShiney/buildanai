import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import { COMPETITORS } from "../../data/competitors";
import { PLAN_ECONOMY, getPlan } from "../../data/plans";
import {
  GAME_STATE_VERSION,
  createDefaultPlans,
  createNewGameState,
  getMetrics,
  getUnlockedPanels,
  migrateGameState,
  startTraining,
  tick,
  type GameState,
  type ModelRecord,
} from "../index";
import { fork, makeGame } from "./testUtils";

function m1Model(
  id: string,
  status: ModelRecord["status"],
  createdDay: number,
): Record<string, unknown> {
  return {
    id,
    tierId: "nano",
    datasetId: "web",
    score: 22,
    categoryScores: { chat: 22, code: 22, reasoning: 22 },
    inferenceWeight: 1,
    userCap: 5_000,
    status,
    revealed: true,
    createdDay,
  };
}

/** Build a realistic Milestone 1 save and strip every M2 field from it. */
function makeM1Save(): Record<string, unknown> {
  let current = makeGame(9);
  current.rack.gpus.push({
    id: "gpu-m1",
    tier: "t1",
    enabled: true,
    slot: 0,
  });
  current.ownedDatasets = ["web", "curated"];
  current = startTraining(current, "nano", "web");
  current.day = 12;
  current.cash = 12_345;
  current.users = 1_500;
  current.stats = {
    ...current.stats,
    installs: 1,
    runsStarted: 3,
    totalTrained: 2,
    bestScore: 24,
  };
  current.models = [
    m1Model("m1-live", "live", 5),
    m1Model("m1-retired", "retired", 2),
  ] as unknown as ModelRecord[];
  current.tutorial.completed = [
    "install",
    "data",
    "train",
    "release",
    "hq",
  ] as GameState["tutorial"]["completed"];

  const raw = structuredClone(current) as unknown as Record<string, unknown>;
  raw.version = 1;
  delete raw.hype;
  delete raw.trust;
  delete raw.trainingShare;
  delete raw.announcement;
  delete raw.disappointment;
  delete raw.plans;
  delete raw.freeServingModelId;
  delete raw.plansUnlocked;
  delete raw.leaderboardUnlocked;
  delete raw.competitors;

  const stats = raw.stats as Record<string, unknown>;
  delete stats.releases;
  delete stats.distillations;
  delete stats.peakUsers;
  delete stats.apiUnlocked;
  delete stats.disappointments;

  for (const key of ["activeRun", "lastRun"] as const) {
    const run = raw[key] as Record<string, unknown> | null;
    if (!run) continue;
    delete run.kind;
    delete run.decisionKinds;
    delete run.decisionThresholds;
  }

  raw.events = (raw.events as GameState["events"]).filter(
    (event) =>
      event.type !== "competitor_release" && event.type !== "competitor_drift",
  );
  return raw;
}

describe("M1 to M2 save migration", () => {
  it("migrates an M1 save with M2 defaults, without mutating the input", () => {
    const raw = makeM1Save();
    const snapshot = JSON.stringify(raw);
    const migrated = migrateGameState(raw);
    expect(migrated).not.toBeNull();
    expect(JSON.stringify(raw)).toBe(snapshot);

    const s = migrated!;
    expect(s.version).toBe(GAME_STATE_VERSION);
    expect(s.version).toBe(2);

    // New flat state fields.
    expect(s.hype).toBe(0);
    expect(s.trust).toBe(BALANCE.hype.trustStart);
    expect(s.trust).toBe(50);
    expect(s.trainingShare).toBe(BALANCE.split.defaultTrainingShare);
    expect(s.trainingShare).toBe(50);
    expect(s.announcement).toBeNull();
    expect(s.disappointment).toEqual({ daysLeft: 0, churn: 0 });

    // Plans start at defaults with no paid users.
    const defaults = createDefaultPlans();
    expect(s.plans).toEqual({
      ...defaults,
      freeLimit: getPlan("free").defaultLimit,
      plusPrice: getPlan("plus").defaultPrice,
      proPrice: getPlan("pro").defaultPrice,
      apiInputPrice: PLAN_ECONOMY.api.defaultInputPrice,
      apiOutputPrice: PLAN_ECONOMY.api.defaultOutputPrice,
    });
    expect(s.plans.plusUsers).toBe(0);
    expect(s.plans.proUsers).toBe(0);
    expect(s.plans.apiCustomers).toBe(0);
    expect(s.freeServingModelId).toBeNull();
    // 1,500 users already passed the Plus threshold.
    expect(s.plansUnlocked).toBe(true);
    // The leaderboard unlocks from the scheduled competitor release.
    expect(s.leaderboardUnlocked).toBe(false);
    expect(s.competitors).toHaveLength(COMPETITORS.length);
    expect(s.competitors.map((c) => c.id)).toEqual(
      COMPETITORS.map((c) => c.id),
    );
    expect(s.competitors[0].score).toBe(COMPETITORS[0].baseScore);

    // Models get the new flag; nothing is deprecated.
    expect(s.models).toHaveLength(2);
    for (const model of s.models) {
      expect(model.deprecated).toBe(false);
      expect(model.deprecatedDay).toBeUndefined();
      expect(model.distilledFrom).toBeUndefined();
    }

    // Training run gets kind and empty decision arrays.
    expect(s.activeRun).not.toBeNull();
    expect(s.activeRun!.kind).toBe("train");
    expect(s.activeRun!.decisionKinds).toEqual([]);
    expect(s.activeRun!.decisionThresholds).toEqual([]);
    expect(s.activeRun!.pendingDecision).toBeNull();

    // Stats are derived or zeroed.
    expect(s.stats.releases).toBe(2);
    expect(s.stats.distillations).toBe(0);
    expect(s.stats.peakUsers).toBe(1_500);
    expect(s.stats.apiUnlocked).toBe(false);
    expect(s.stats.disappointments).toBe(0);
    // Existing M1 stats are untouched.
    expect(s.stats.installs).toBe(1);
    expect(s.stats.runsStarted).toBe(3);
    expect(s.stats.bestScore).toBe(24);

    // Unknown tutorial ids are dropped, M1 steps kept.
    expect(s.tutorial.completed).toEqual([
      "install",
      "data",
      "train",
      "release",
    ]);

    // Leaderboard events get scheduled from the current day.
    const release = s.events.find((e) => e.type === "competitor_release");
    expect(release?.day).toBe(s.day + 1);
    const drift = s.events.find((e) => e.type === "competitor_drift");
    expect(drift?.day).toBe(s.day + BALANCE.leaderboard.driftEveryDays);
    const ids = s.events.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(s.nextEventId).toBeGreaterThan(Math.max(...ids));

    // Preserved M1 fields.
    expect(s.day).toBe(12);
    expect(s.cash).toBe(12_345);
    expect(s.users).toBe(1_500);
    expect(s.rack.gpus).toHaveLength(1);
    expect(s.ownedDatasets).toEqual(["web", "curated"]);
  });

  it("produces a save that ticks cleanly after migration", () => {
    const s = migrateGameState(makeM1Save())!;
    const next = tick(s);
    expect(next.day).toBe(13);
    expect(next.gameOver).toBe(false);
    expect(next.cash).toBeLessThan(s.cash);
    expect(next.cash).toBeGreaterThan(0);
    // The migrated run makes progress with its M1 fields intact.
    expect(next.activeRun?.kind).toBe("train");
    expect(Number.isFinite(next.cash)).toBe(true);
    // Leaderboard unlocks on the first tick after migration.
    expect(next.leaderboardUnlocked).toBe(true);
    expect(getUnlockedPanels(next)).toContain("leaderboard");
    // Hype decays from zero without going negative.
    expect(next.hype).toBe(0);
    // The first Plus users convert automatically once Plus is unlocked.
    expect(getMetrics(next).dailyRevenue).toBeGreaterThan(0);
  });

  it("unlocks Plus on migration only when the save already has 1,000+ users", () => {
    const raw = makeM1Save();
    raw.users = 999;
    const s = migrateGameState(raw)!;
    expect(s.plansUnlocked).toBe(false);
    const raw2 = makeM1Save();
    raw2.users = 1_000;
    expect(migrateGameState(raw2)!.plansUnlocked).toBe(true);
  });

  it("handles missing activeRun and legacy model arrays", () => {
    const raw = makeM1Save();
    raw.activeRun = null;
    raw.lastRun = null;
    raw.models = [];
    const s = migrateGameState(raw)!;
    expect(s.activeRun).toBeNull();
    expect(s.stats.releases).toBe(0);
    expect(s.stats.peakUsers).toBe(1_500);
    expect(() => tick(s)).not.toThrow();
  });

  it("rejects unknown versions, passes v2 through, and rejects junk", () => {
    expect(migrateGameState(null)).toBeNull();
    expect(migrateGameState("save")).toBeNull();
    expect(migrateGameState({})).toBeNull();
    expect(migrateGameState({ version: 0 })).toBeNull();
    expect(migrateGameState({ version: 3 })).toBeNull();

    const current = fork(makeGame(3));
    expect(migrateGameState(current)).toBe(current);

    const copy = fork(current);
    expect(migrateGameState(copy)).toBe(copy);
  });

  it("new games start on version 2 with defaults and the day-5 competitor event", () => {
    const s = createNewGameState({
      name: "Fresh Labs",
      logo: { shape: "circle", icon: "cpu", color: "#FF6B35" },
      cityId: "jakarta",
      seed: 4,
    });
    expect(s.version).toBe(2);
    expect(s.hype).toBe(0);
    expect(s.trust).toBe(50);
    expect(s.trainingShare).toBe(50);
    expect(s.announcement).toBeNull();
    expect(s.disappointment).toEqual({ daysLeft: 0, churn: 0 });
    expect(s.plans).toEqual(createDefaultPlans());
    expect(s.freeServingModelId).toBeNull();
    expect(s.plansUnlocked).toBe(false);
    expect(s.leaderboardUnlocked).toBe(false);
    expect(s.competitors).toHaveLength(7);
    expect(
      s.events.some(
        (event) =>
          event.type === "competitor_release" &&
          event.day === BALANCE.leaderboard.firstCompetitorReleaseDay,
      ),
    ).toBe(true);
    expect(
      s.events.some(
        (event) =>
          event.type === "competitor_drift" &&
          event.day === BALANCE.leaderboard.driftEveryDays,
      ),
    ).toBe(true);
  });
});
