import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import { COMPETITORS } from "../../data/competitors";
import { CONTINENT_IDS } from "../../data/continents";
import { CLOUD_RENTAL, TRUST } from "../../data/m3";
import { PLAN_ECONOMY, getPlan } from "../../data/plans";
import { STAFF_ECONOMY } from "../../data/staff";
import {
  GAME_STATE_VERSION,
  createDefaultPlans,
  createDefaultStats,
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

/** Build a realistic Milestone 1 save and strip every M2 and M3 field. */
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
  current.stats.installs = 1;
  current.stats.runsStarted = 3;
  current.stats.totalTrained = 2;
  current.stats.bestScore = 24;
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
  for (const key of [
    "staff",
    "candidates",
    "cloudCompute",
    "forcedCollection",
    "pendingIncident",
    "pendingPoach",
    "priceWars",
    "openWeightsWaves",
    "rivalDcs",
    "news",
    "nextNewsId",
    "regions",
    "rackUtilStreak",
    "regionRedStreak",
  ]) {
    delete raw[key];
  }

  const stats = raw.stats as Record<string, unknown>;
  // Strip M2/M3 stat keys, keeping the M1 counters.
  for (const key of Object.keys(createDefaultStats())) {
    if (
      ["installs", "runsStarted", "totalTrained", "bestScore", "fundingRaised", "daysOverloaded"].includes(
        key,
      )
    ) {
      continue;
    }
    delete stats[key];
  }

  for (const key of ["activeRun", "lastRun"] as const) {
    const run = raw[key] as Record<string, unknown> | null;
    if (!run) continue;
    delete run.kind;
    delete run.decisionKinds;
    delete run.decisionThresholds;
  }

  raw.events = (raw.events as GameState["events"]).filter(
    (event) =>
      event.type !== "competitor_release" &&
      event.type !== "competitor_drift" &&
      event.type !== "staff_refresh" &&
      event.type !== "incident_check" &&
      event.type !== "rival_action",
  );
  return raw;
}

/** Build a realistic Milestone 2 save and strip the M3 fields. */
function makeM2Save(): Record<string, unknown> {
  let current = makeGame(17);
  current.rack.gpus.push({
    id: "gpu-m2",
    tier: "t1",
    enabled: true,
    slot: 0,
  });
  current.ownedDatasets = ["web", "curated"];
  current = startTraining(current, "nano", "web");
  current.day = 20;
  current.cash = 30_000;
  current.users = 2_400;
  current.trust = 72;
  current.hype = 25;
  current.plansUnlocked = true;
  current.plans.plusUsers = 30;
  current.leaderboardUnlocked = true;
  current.models = [
    {
      ...m1Model("m2-live", "live", 14),
      score: 31,
      categoryScores: { chat: 31, code: 31, reasoning: 31 },
      userCap: 11_000,
      deprecated: false,
    },
  ] as unknown as ModelRecord[];
  current.stats.installs = 1;
  current.stats.runsStarted = 2;
  current.stats.totalTrained = 1;
  current.stats.bestScore = 31;
  current.stats.releases = 1;
  current.stats.peakUsers = 2_400;

  const raw = structuredClone(current) as unknown as Record<string, unknown>;
  raw.version = 2;
  for (const key of [
    "staff",
    "candidates",
    "cloudCompute",
    "forcedCollection",
    "pendingIncident",
    "pendingPoach",
    "priceWars",
    "openWeightsWaves",
    "rivalDcs",
    "news",
    "nextNewsId",
    "regions",
    "rackUtilStreak",
    "regionRedStreak",
  ]) {
    delete raw[key];
  }
  const stats = raw.stats as Record<string, unknown>;
  for (const key of Object.keys(createDefaultStats())) {
    if (!(key in stats)) continue;
    if (key === "incidents" || key === "rivalActions" || key === "cloudDays") {
      delete stats[key];
    }
  }
  raw.events = (raw.events as GameState["events"]).filter(
    (event) =>
      event.type !== "staff_refresh" &&
      event.type !== "incident_check" &&
      event.type !== "rival_action",
  );
  return raw;
}

describe("M3 save migration", () => {
  it("migrates an M1 save to v3 with M2 and M3 defaults, without mutating the input", () => {
    const raw = makeM1Save();
    const snapshot = JSON.stringify(raw);
    const migrated = migrateGameState(raw);
    expect(migrated).not.toBeNull();
    expect(JSON.stringify(raw)).toBe(snapshot);

    const s = migrated!;
    expect(s.version).toBe(GAME_STATE_VERSION);
    expect(s.version).toBe(5);

    // M4 defaults: founder keeps full equity, board starts neutral, no PPA.
    expect(s.equity).toBe(1);
    expect(s.boardTrust).toBe(50);
    expect(s.stage).toBe("startup");
    expect(s.ppaStatus).toBe("none");
    expect(s.enterpriseContracts).toEqual([]);
    expect(s.pendingProspect).toBeNull();
    expect(s.pendingCoup).toBeNull();
    expect(s.pendingAcquisition).toBeNull();
    expect(s.ending).toBeNull();
    expect(s.mode).toBe("normal");
    expect(s.world.pendingEvent).toBeNull();
    expect(s.world.chipShortageDays).toBe(0);
    expect(s.plans.businessPrice).toBe(25);
    expect(s.plans.businessSeats).toBe(0);
    // Legacy flat funding offers are dropped; cash stays.
    expect(s.fundingOffers).toEqual([]);
    expect(s.roundIndex).toBe(0);
    expect(s.events.some((e) => e.type === "world_event")).toBe(true);
    expect(s.events.some((e) => e.type === "board_check")).toBe(true);
    expect(s.events.some((e) => e.type === "enterprise_check")).toBe(true);

    // M2 flat state fields.
    expect(s.hype).toBe(0);
    expect(s.trust).toBe(BALANCE.hype.trustStart);
    expect(s.trust).toBe(50);
    expect(s.trainingShare).toBe(BALANCE.split.defaultTrainingShare);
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
    expect(s.plansUnlocked).toBe(true);
    expect(s.leaderboardUnlocked).toBe(false);
    expect(s.competitors).toHaveLength(COMPETITORS.length);
    expect(s.competitors.map((c) => c.id)).toEqual(
      COMPETITORS.map((c) => c.id),
    );

    // M3 defaults: empty roster, seeded candidates, initialized regions.
    expect(s.staff).toEqual([]);
    expect(s.candidates).toHaveLength(STAFF_ECONOMY.candidatesPerRefresh);
    for (const candidate of s.candidates) {
      expect(candidate.salary).toBeGreaterThan(0);
      expect(candidate.traits.length).toBeLessThanOrEqual(2);
    }
    expect(s.cloudCompute).toBe(0);
    expect(s.forcedCollection).toBe(false);
    expect(s.pendingIncident).toBeNull();
    expect(s.pendingPoach).toBeNull();
    expect(s.priceWars).toEqual([]);
    expect(s.openWeightsWaves).toEqual([]);
    expect(s.rivalDcs).toEqual([]);
    expect(s.news).toEqual([]);
    expect(s.nextNewsId).toBe(1);
    expect(s.regions).toHaveLength(CONTINENT_IDS.length);
    expect(s.regions.map((region) => region.id)).toEqual([...CONTINENT_IDS]);
    expect(s.regions.every((region) => region.dataCenter === null)).toBe(true);
    const home = s.regions.find((region) => region.id === "asia");
    expect(home?.cityId).toBe("jakarta");
    expect(s.rackUtilStreak).toBe(0);
    expect(s.regionRedStreak).toBe(0);

    // Models get M3 capability defaults.
    expect(s.models).toHaveLength(2);
    for (const model of s.models) {
      expect(model.deprecated).toBe(false);
      expect(model.gap).toBe(0);
      expect(model.trueCapability).toBe(model.score);
      expect(model.redTeamDone).toBe(false);
      expect(model.servedFree).toBe(true);
    }

    // Training run gets kind, empty decisions, and M3 quality fields.
    expect(s.activeRun).not.toBeNull();
    expect(s.activeRun!.kind).toBe("train");
    expect(s.activeRun!.decisionKinds).toEqual([]);
    expect(s.activeRun!.decisionThresholds).toEqual([]);
    expect(s.activeRun!.dataQualityBonus).toBe(0);
    expect(s.activeRun!.flywheelBonus).toBe(0);

    // Stats keep M1 values and gain M3 defaults.
    expect(s.stats.releases).toBe(2);
    expect(s.stats.peakUsers).toBe(1_500);
    expect(s.stats.installs).toBe(1);
    expect(s.stats.runsStarted).toBe(3);
    expect(s.stats.bestScore).toBe(24);
    expect(s.stats.incidents).toBe(0);
    expect(s.stats.rivalActions).toBe(0);
    expect(s.stats.rivalPassedPlayer).toBe(false);

    // Unknown tutorial ids are dropped, M1 steps kept.
    expect(s.tutorial.completed).toEqual([
      "install",
      "data",
      "train",
      "release",
    ]);

    // M2 and M3 queue jobs are scheduled from the current day.
    const release = s.events.find((e) => e.type === "competitor_release");
    expect(release?.day).toBe(s.day + 1);
    const drift = s.events.find((e) => e.type === "competitor_drift");
    expect(drift?.day).toBe(s.day + BALANCE.leaderboard.driftEveryDays);
    const refresh = s.events.find((e) => e.type === "staff_refresh");
    expect(refresh?.day).toBe(s.day + STAFF_ECONOMY.refreshEveryDays);
    const incident = s.events.find((e) => e.type === "incident_check");
    expect(incident?.day).toBe(s.day + 1);
    const rivalEvents = s.events.filter((e) => e.type === "rival_action");
    expect(rivalEvents).toHaveLength(COMPETITORS.length);
    expect(new Set(rivalEvents.map((e) => (e.type === "rival_action" ? e.labId : ""))).size).toBe(
      COMPETITORS.length,
    );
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

  it("migrates an M2 save to v3, keeping trust that already moved", () => {
    const raw = makeM2Save();
    const snapshot = JSON.stringify(raw);
    const migrated = migrateGameState(raw);
    expect(migrated).not.toBeNull();
    expect(JSON.stringify(raw)).toBe(snapshot);

    const s = migrated!;
    expect(s.version).toBe(5);
    expect(s.day).toBe(20);
    expect(s.equity).toBe(1);
    expect(s.boardTrust).toBe(50);
    expect(s.cash).toBe(30_000);
    // M2 trust is preserved, not reset to 50.
    expect(s.trust).toBe(72);
    expect(s.hype).toBe(25);
    expect(s.plansUnlocked).toBe(true);
    expect(s.plans.plusUsers).toBe(30);
    expect(s.leaderboardUnlocked).toBe(true);
    expect(s.models).toHaveLength(1);
    expect(s.models[0].score).toBe(31);
    expect(s.models[0].gap).toBe(0);

    // M3 state is initialized.
    expect(s.staff).toEqual([]);
    expect(s.candidates).toHaveLength(STAFF_ECONOMY.candidatesPerRefresh);
    expect(s.regions).toHaveLength(CONTINENT_IDS.length);
    expect(s.regions.find((region) => region.id === "asia")?.cityId).toBe(
      "jakarta",
    );
    expect(s.cloudCompute).toBe(0);
    expect(s.stats.installs).toBe(1);
    expect(s.stats.releases).toBe(1);
    expect(s.stats.peakUsers).toBe(2_400);
    expect(s.stats.incidents).toBe(0);

    // No duplicate M2 events; the new M3 jobs are added once.
    expect(s.events.filter((e) => e.type === "competitor_release")).toHaveLength(1);
    expect(s.events.filter((e) => e.type === "competitor_drift")).toHaveLength(1);
    expect(s.events.filter((e) => e.type === "staff_refresh")).toHaveLength(1);
    expect(s.events.filter((e) => e.type === "incident_check")).toHaveLength(1);
    expect(s.events.filter((e) => e.type === "rival_action")).toHaveLength(
      COMPETITORS.length,
    );
    const ids = s.events.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("produces a migrated save that ticks cleanly", () => {
    const s = migrateGameState(makeM1Save())!;
    const next = tick(s);
    expect(next.day).toBe(13);
    expect(next.gameOver).toBe(false);
    expect(next.cash).toBeLessThan(s.cash);
    expect(next.cash).toBeGreaterThan(0);
    expect(next.activeRun?.kind).toBe("train");
    expect(Number.isFinite(next.cash)).toBe(true);
    expect(next.leaderboardUnlocked).toBe(true);
    expect(getUnlockedPanels(next)).toContain("leaderboard");
    expect(getUnlockedPanels(next)).toContain("staff");
    expect(next.hype).toBe(0);
    expect(getMetrics(next).dailyRevenue).toBeGreaterThan(0);
    expect(next.staff).toEqual([]);
    expect(next.cloudCompute).toBe(0);
    expect(getMetrics(next).cloudCost).toBe(0);
    expect(CLOUD_RENTAL.costPerComputeDay).toBe(15);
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

  it("rejects unknown versions, passes v3 through, and rejects junk", () => {
    expect(migrateGameState(null)).toBeNull();
    expect(migrateGameState("save")).toBeNull();
    expect(migrateGameState({})).toBeNull();
    expect(migrateGameState({ version: 0 })).toBeNull();
    expect(migrateGameState({ version: 6 })).toBeNull();

    const current = fork(makeGame(3));
    expect(migrateGameState(current)).toBe(current);

    const copy = fork(current);
    expect(migrateGameState(copy)).toBe(copy);
  });

  it("new games start on version 5 with M4 and M5 defaults and queue jobs", () => {
    const s = createNewGameState({
      name: "Fresh Labs",
      logo: { shape: "circle", icon: "cpu", color: "#FF6B35" },
      cityId: "jakarta",
      seed: 4,
    });
    expect(s.version).toBe(5);
    expect(s.equity).toBe(1);
    expect(s.boardTrust).toBe(50);
    expect(s.stage).toBe("garage");
    expect(s.ppaStatus).toBe("none");
    expect(s.hype).toBe(0);
    expect(s.trust).toBe(TRUST.max / 2);
    expect(s.trainingShare).toBe(50);
    expect(s.plans).toEqual(createDefaultPlans());
    expect(s.competitors).toHaveLength(7);
    expect(s.staff).toEqual([]);
    expect(s.candidates).toHaveLength(STAFF_ECONOMY.candidatesPerRefresh);
    expect(s.regions).toHaveLength(CONTINENT_IDS.length);
    expect(s.nextNewsId).toBe(1);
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
    expect(
      s.events.some(
        (event) =>
          event.type === "staff_refresh" &&
          event.day === STAFF_ECONOMY.refreshEveryDays,
      ),
    ).toBe(true);
    expect(
      s.events.filter((event) => event.type === "rival_action"),
    ).toHaveLength(COMPETITORS.length);
    expect(s.events.some((event) => event.type === "incident_check")).toBe(true);
  });
});
