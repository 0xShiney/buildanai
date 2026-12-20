import { describe, expect, it } from "vitest";
import { getCity } from "../../data/cities";
import { CONTINENT_IDS } from "../../data/continents";
import { CLOUD_RENTAL, FLYWHEEL } from "../../data/m3";
import { REGION_ECONOMY, REGION_HUBS } from "../../data/regions";
import {
  acquireDataset,
  buyDataCenter,
  cancelCloud,
  getCloudCap,
  getCloudDailyCost,
  getEffectiveCloudCompute,
  getFlywheelBonus,
  getIncidentChance,
  getMetrics,
  getOptInRate,
  getOptInUsers,
  getRegionGrowthFactor,
  getRegionMarket,
  getRegionShares,
  getRegionStatuses,
  installGpu,
  isHomeRegion,
  rentCloud,
  setForcedCollection,
  startTraining,
  tick,
  toggleGpu,
  type GameState,
} from "../index";
import {
  addModel,
  fork,
  makeGame,
  makeModelRecord,
  withBasicTutorialDone,
} from "./testUtils";

const EPS = 1e-9;

function withOneRack(base: GameState): GameState {
  let s = fork(base);
  s.rack.inventory.push("t1");
  s = installGpu(s, 0);
  return s;
}

function withLiveNano(
  base: GameState,
  options: { users?: number; score?: number; userCap?: number } = {},
): GameState {
  let s = fork(base);
  s.users = options.users ?? 0;
  s = addModel(
    s,
    makeModelRecord(s, "nano", "live", {
      score: options.score ?? 25,
      userCap: options.userCap ?? 1_000_000,
    }),
  );
  return s;
}

describe("data flywheel", () => {
  it("computes opt-in rate from trust and 100% when forced", () => {
    const s = makeGame(1);
    s.trust = 0;
    expect(getOptInRate(s)).toBeCloseTo(FLYWHEEL.trustOffset, 12);
    s.trust = 50;
    expect(getOptInRate(s)).toBeCloseTo(0.1 + 50 / 250, 12); // 0.3
    s.trust = 100;
    expect(getOptInRate(s)).toBeCloseTo(0.5, 12);
    s.forcedCollection = true;
    expect(getOptInRate(s)).toBe(1);
  });

  it("computes flywheel bonus from opted-in users, capped at +15 and doubled when forced", () => {
    const s = makeGame(2);
    s.trust = 50;
    s.users = 5_000;
    expect(getOptInUsers(s)).toBeCloseTo(1_500, 10);
    expect(getFlywheelBonus(s)).toBeCloseTo(1.5, 12);

    s.users = 100_000;
    expect(getFlywheelBonus(s)).toBeCloseTo(FLYWHEEL.cap, 12); // base capped at 15

    s.users = 5_000;
    s.forcedCollection = true;
    expect(getOptInUsers(s)).toBeCloseTo(5_000, 10);
    // Forced: every user opts in, so 5,000 / 1,000 = 5, doubled to 10.
    expect(getFlywheelBonus(s)).toBeCloseTo(10, 12);

    s.users = 100_000;
    expect(getFlywheelBonus(s)).toBeCloseTo(FLYWHEEL.cap * FLYWHEEL.forcedMultiplier, 12);
  });

  it("feeds flywheel and data-engineer bonuses into the next training run", () => {
    let s = withBasicTutorialDone(makeGame(3));
    s.cash = 100_000;
    s.users = 20_000;
    s.trust = 50;
    s = withOneRack(s);
    s = acquireDataset(s, "web");
    const expectedFlywheel = getFlywheelBonus(s);
    expect(expectedFlywheel).toBeCloseTo(6, 12);
    s = startTraining(s, "nano", "web");
    expect(s.activeRun!.flywheelBonus).toBeCloseTo(expectedFlywheel, 12);
    expect(s.activeRun!.dataQualityBonus).toBe(0);

    // A data engineer adds +5 data quality to the stored run snapshot.
    let withDe = withOneRack(makeGame(3));
    withDe.cash = 100_000;
    withDe = acquireDataset(withDe, "web");
    withDe.staff.push({
      id: "de-1",
      role: "dataEngineer",
      quality: 1,
      traits: [],
      salary: 100,
      hiredDay: 0,
      effectMultiplier: 1,
    });
    withDe = startTraining(withDe, "nano", "web");
    expect(withDe.activeRun!.dataQualityBonus).toBeCloseTo(5, 12);
  });

  it("forced collection is a trap: trust drains 0.5/day and can be turned off", () => {
    const base = withBasicTutorialDone(makeGame(4));
    base.cash = 100_000;
    base.trust = 50;
    const on = setForcedCollection(base, true);
    expect(on.forcedCollection).toBe(true);
    const after = tick(on);
    expect(after.trust).toBeCloseTo(50 - 0.5, 10);

    const off = setForcedCollection(after, false);
    expect(off.forcedCollection).toBe(false);
    const afterOff = tick(off);
    expect(afterOff.trust).toBeCloseTo(after.trust, 10);

    // Same toggle is idempotent.
    expect(setForcedCollection(on, true)).toBe(on);
  });

  it("forced collection raises incident chance by 50% while on", () => {
    const off = fork(makeGame(5));
    const model = makeModelRecord(off, "nano", "live", { score: 25 });
    model.gap = 2;
    off.models = [model];
    const on = fork(off);
    on.forcedCollection = true;
    expect(getIncidentChance(on, model)).toBeCloseTo(
      getIncidentChance(off, model) * FLYWHEEL.forcedIncidentFactor,
      12,
    );
  });
});

describe("cloud rental", () => {
  it("caps rental at 2× owned enabled compute and charges $15 per compute-day", () => {
    const base = withBasicTutorialDone(makeGame(6));
    base.cash = 100_000;
    expect(getCloudCap(base)).toBe(0);
    expect(rentCloud(base, 1)).toBe(base); // no owned compute => no rental

    let s = withOneRack(base); // 1 owned compute
    expect(getCloudCap(s)).toBe(2);
    s = rentCloud(s, 5);
    expect(s.cloudCompute).toBe(2);
    expect(getEffectiveCloudCompute(s)).toBe(2);
    expect(getCloudDailyCost(s)).toBe(2 * CLOUD_RENTAL.costPerComputeDay);
    expect(getCloudDailyCost(s)).toBe(30);

    const metrics = getMetrics(s);
    expect(metrics.cloudCompute).toBe(2);
    expect(metrics.cloudCap).toBe(2);
    expect(metrics.cloudCost).toBe(30);
    expect(metrics.hqRawCompute).toBe(1);
    expect(metrics.effectiveCompute).toBeCloseTo(3, 10);

    s = cancelCloud(s, 1);
    expect(s.cloudCompute).toBe(1);
    expect(getCloudDailyCost(s)).toBe(15);
    s = cancelCloud(s);
    expect(s.cloudCompute).toBe(0);
    expect(cancelCloud(s)).toBe(s);
  });

  it("drops rented cloud above the cap when owned GPUs are disabled and rejects bad input", () => {
    const s = withOneRack(withBasicTutorialDone(makeGame(18)));
    s.cash = 100_000;
    expect(rentCloud(s, Number.NaN)).toBe(s);
    expect(cancelCloud(s, Number.NaN)).toBe(s);

    const rented = rentCloud(s, 2);
    expect(rented.cloudCompute).toBe(2);
    const gpuId = rented.rack.gpus[0].id;
    const disabled = toggleGpu(rented, gpuId);
    expect(getCloudCap(disabled)).toBe(0);
    expect(disabled.cloudCompute).toBe(0);
    expect(getCloudDailyCost(disabled)).toBe(0);
    expect(cancelCloud(disabled, 1)).toBe(disabled);

    const reenabled = toggleGpu(disabled, gpuId);
    expect(getCloudCap(reenabled)).toBe(2);
    expect(reenabled.cloudCompute).toBe(0);
  });

  it("renting forever bleeds $15 per unit per day", () => {
    const base = withOneRack(withBasicTutorialDone(makeGame(7)));
    base.cash = 50_000;
    const rented = rentCloud(base, 2);
    const a = tick(base);
    const b = tick(rented);
    expect(a.cash - b.cash).toBeCloseTo(30, 6);
    expect(b.stats.cloudDays).toBe(1);
    expect(a.stats.cloudDays).toBe(0);
  });

  it("joins the compute pool for training speed", () => {
    let base = withOneRack(withBasicTutorialDone(makeGame(8)));
    base.cash = 100_000;
    base = acquireDataset(base, "web");
    base = startTraining(base, "nano", "web");
    const without = getMetrics(base).trainingSpeed;
    const withCloud = getMetrics(rentCloud(base, 1)).trainingSpeed;
    expect(withCloud).toBeGreaterThan(without);
  });

  it("pays off during a launch spike by clearing overload and improving retention", () => {
    const base = withLiveNano(withOneRack(withBasicTutorialDone(makeGame(9))), {
      users: 5_000,
    });
    base.cash = 1_000_000;
    base.hype = 40; // normal growth, not in a disappointment
    const before = getMetrics(base);
    expect(before.overloaded).toBe(true);
    const rented = rentCloud(base, 2);
    const after = getMetrics(rented);
    expect(after.overloaded).toBe(false);
    expect(after.cloudServingInference).toBe(true);

    // One day with cloud: more users than without, for $30 of rental.
    const dry = tick(base);
    const withCloud = tick(rented);
    expect(withCloud.pendingIncident).toBe(dry.pendingIncident);
    if (!dry.pendingIncident) {
      expect(withCloud.users).toBeGreaterThan(dry.users);
    }
  });

  it("adds a +10% latency penalty when rented compute serves inference", () => {
    const base = withLiveNano(withOneRack(withBasicTutorialDone(makeGame(10))), {
      users: 50_000,
      userCap: 1_000_000,
    });
    base.cash = 1_000_000;
    base.hype = 10;
    const before = getMetrics(base);
    expect(before.overloaded).toBe(true);
    expect(before.cloudServingInference).toBe(false);
    const rented = rentCloud(base, 1);
    const after = getMetrics(rented);
    expect(after.overloaded).toBe(true); // still overloaded: latency base unchanged
    expect(after.cloudServingInference).toBe(true);
    expect(after.latencyMs).toBe(
      Math.round(before.latencyMs * (1 + CLOUD_RENTAL.inferenceLatencyPenalty)),
    );
    expect(CLOUD_RENTAL.inferenceLatencyPenalty).toBe(0.1);
  });

  it("does not charge the inference latency penalty when no inference uses cloud", () => {
    let base = withOneRack(withBasicTutorialDone(makeGame(11)));
    base.cash = 100_000;
    base = acquireDataset(base, "web");
    base = startTraining(base, "nano", "web"); // no live model, training only
    const without = getMetrics(base);
    const withCloud = getMetrics(rentCloud(base, 1));
    expect(withCloud.cloudServingInference).toBe(false);
    expect(without.latencyMs).toBe(0);
    expect(withCloud.latencyMs).toBe(0);
  });
});

describe("second data center and regions", () => {
  it("initializes all regions with the home city and hub cities", () => {
    const s = makeGame(12, "jakarta");
    expect(s.regions.map((region) => region.id)).toEqual([...CONTINENT_IDS]);
    for (const region of s.regions) {
      expect(region.dataCenter).toBeNull();
      const expectedCity =
        region.id === "asia" ? "jakarta" : REGION_HUBS[region.id];
      expect(region.cityId).toBe(expectedCity);
    }
    expect(isHomeRegion(s, "asia")).toBe(true);
    expect(isHomeRegion(s, "europe")).toBe(false);
  });

  it("splits users 60% home and 40% weighted by market across other regions", () => {
    const s = makeGame(13, "jakarta");
    const shares = getRegionShares(s);
    expect(shares.asia).toBeCloseTo(REGION_ECONOMY.homeShare, 12);
    const awayIds = CONTINENT_IDS.filter((id) => id !== "asia");
    const awayTotal = awayIds.reduce((sum, id) => sum + shares[id], 0);
    expect(awayTotal).toBeCloseTo(REGION_ECONOMY.awayShare, 12);
    const marketTotal = awayIds.reduce(
      (sum, id) => sum + getCity(REGION_HUBS[id]).market,
      0,
    );
    for (const id of awayIds) {
      expect(shares[id]).toBeCloseTo(
        (REGION_ECONOMY.awayShare * getCity(REGION_HUBS[id]).market) / marketTotal,
        12,
      );
    }
    const total = CONTINENT_IDS.reduce((sum, id) => sum + shares[id], 0);
    expect(total).toBeCloseTo(1, 12);
  });

  it("marks regions without a DC red and 2× latency, then turns green after buying one", () => {
    let base = withBasicTutorialDone(makeGame(14, "jakarta"));
    base.cash = 100_000;
    base.users = 10_000;
    base.hype = 30;
    base = withLiveNano(base, { users: 10_000 });

    const beforeStatuses = getRegionStatuses(base);
    const europeBefore = beforeStatuses.find((item) => item.region.id === "europe")!;
    expect(europeBefore.hasDataCenter).toBe(false);
    expect(europeBefore.red).toBe(true);
    expect(europeBefore.users).toBeGreaterThan(25);
    expect(europeBefore.latencyMultiplier).toBeGreaterThanOrEqual(
      REGION_ECONOMY.noDcLatencyMultiplier,
    );
    const growthBefore = getRegionGrowthFactor(base);
    expect(growthBefore).toBeCloseTo(1, 12); // no owned bonus, no rival penalty

    const capitalBefore = base.cash;
    const bought = buyDataCenter(base, "europe");
    expect(bought).not.toBe(base);
    expect(bought.cash).toBe(capitalBefore - 25_000); // $20,000 base + $5,000 rack
    expect(bought.stats.dataCentersBuilt).toBe(1);

    const europe = bought.regions.find((region) => region.id === "europe")!;
    expect(europe.dataCenter).not.toBeNull();
    const rack = europe.dataCenter!.rack;
    expect(rack.gpus).toHaveLength(4);
    expect(rack.gpus.every((gpu) => gpu.tier === "t2")).toBe(true);
    expect(rack.powerCapacityKW).toBe(4);
    expect(rack.cooling).toBe("crac");
    expect(rack.breakerOn).toBe(true);
    expect(rack.gpus.map((gpu) => gpu.slot)).toEqual([0, 1, 2, 3]);
    expect(getMetrics(bought).dataCenterCompute).toBeCloseTo(14, 6);

    const europeAfter = getRegionStatuses(bought).find(
      (item) => item.region.id === "europe",
    )!;
    expect(europeAfter.hasDataCenter).toBe(true);
    expect(europeAfter.red).toBe(false);
    expect(europeAfter.capacity).toBeGreaterThan(0);
    expect(europeAfter.latencyMs).toBeLessThan(europeBefore.latencyMs);

    // Growth goes up by share × market × 0.5 for the local, non-red DC.
    const shares = getRegionShares(bought);
    const expected =
      1 +
      shares.europe *
        getCity(REGION_HUBS.europe).market *
        REGION_ECONOMY.dcGrowthBonus;
    const growthAfter = getRegionGrowthFactor(bought);
    expect(growthAfter).toBeCloseTo(expected, 12);
    expect(growthAfter).toBeGreaterThan(growthBefore);
  });

  it("rejects home, duplicate, and unaffordable data center purchases", () => {
    const base = makeGame(15, "jakarta");
    base.cash = 100_000;
    expect(buyDataCenter(base, "asia")).toBe(base);

    const broke = fork(base);
    broke.cash = 24_999;
    expect(buyDataCenter(broke, "europe")).toBe(broke);

    const bought = buyDataCenter(base, "europe");
    expect(buyDataCenter(bought, "europe")).toBe(bought);
  });

  it("an unanswered rival DC slows regional growth; opening your own answers it", () => {
    const base = makeGame(16, "jakarta");
    base.users = 10_000;
    const shares = getRegionShares(base);
    const europeShare = shares.europe;
    const londonMarket = getCity(REGION_HUBS.europe).market;

    const withRival = fork(base);
    withRival.rivalDcs.push({ labId: "nimbus", regionId: "europe", day: 1 });
    expect(getRegionMarket(withRival, "europe")).toBeCloseTo(
      londonMarket * (1 - REGION_ECONOMY.rivalDcGrowthPenalty),
      12,
    );
    const penalized = 1 - europeShare * REGION_ECONOMY.rivalDcGrowthPenalty;
    expect(getRegionGrowthFactor(withRival)).toBeCloseTo(penalized, 12);
    expect(getRegionGrowthFactor(withRival)).toBeLessThan(1);

    const status = getRegionStatuses(withRival).find(
      (item) => item.region.id === "europe",
    )!;
    expect(status.hasRivalDataCenter).toBe(true);
    expect(status.hasDataCenter).toBe(false);
    expect(status.red).toBe(true);

    withRival.cash = 100_000;
    const answered = buyDataCenter(withRival, "europe");
    expect(getRegionMarket(answered, "europe")).toBeCloseTo(londonMarket, 12);
    const answeredFactor =
      1 + europeShare * londonMarket * REGION_ECONOMY.dcGrowthBonus;
    expect(getRegionGrowthFactor(answered)).toBeCloseTo(answeredFactor, 12);
    expect(getRegionGrowthFactor(answered)).toBeGreaterThan(1);
    const answeredStatus = getRegionStatuses(answered).find(
      (item) => item.region.id === "europe",
    )!;
    expect(answeredStatus.hasRivalDataCenter).toBe(true);
    expect(answeredStatus.hasDataCenter).toBe(true);
    expect(answeredStatus.red).toBe(false);
  });

  it("does not mark a region red before it has enough users", () => {
    const base = makeGame(17, "jakarta");
    base.users = 100;
    const statuses = getRegionStatuses(base);
    for (const status of statuses) {
      if (status.users + EPS < REGION_ECONOMY.redMinUsers) {
        expect(status.red).toBe(false);
      }
    }
  });
});
