import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import {
  getAllocationProjection,
  getEtaDays,
  getMetrics,
  setTrainingShare,
  startTraining,
  tick,
  type GameState,
} from "../index";
import {
  addModel,
  fork,
  makeGame,
  makeModelRecord,
  withBasicTutorialDone,
} from "./testUtils";

function installT1(state: GameState): GameState {
  const s = fork(state);
  s.rack.gpus.push({ id: "gpu-test-1", tier: "t1", enabled: true, slot: 0 });
  return s;
}

/** One T1 (1 compute), a live Nano, 1,000 users (0.5 demand), active Nano run. */
function allocatingState(): GameState {
  let s = withBasicTutorialDone(makeGame(61));
  s.cash = 200_000;
  s = installT1(s);
  s = addModel(
    s,
    makeModelRecord(s, "nano", "live", { score: 45, userCap: 10_000 }),
  );
  s.users = 1_000;
  s.ownedDatasets = ["web"];
  s.hype = 0;
  s = startTraining(s, "nano", "web");
  return s;
}

describe("allocation slider", () => {
  it("starts at 50% and clamps the share to 0-100", () => {
    const s = makeGame(61);
    expect(s.trainingShare).toBe(BALANCE.split.defaultTrainingShare);
    expect(s.trainingShare).toBe(50);
    expect(setTrainingShare(s, 150).trainingShare).toBe(100);
    expect(setTrainingShare(s, -20).trainingShare).toBe(0);
    expect(setTrainingShare(s, 49.6).trainingShare).toBe(50);
    expect(setTrainingShare(s, 73.2).trainingShare).toBe(73);
    expect(setTrainingShare(s, Number.NaN)).toBe(s);
    const once = setTrainingShare(s, 80);
    expect(setTrainingShare(once, 80)).toBe(once);
  });

  it("splits compute between training speed and inference capacity immediately", () => {
    const base = allocatingState();
    // 50/50: 0.5 training, 0.5 inference against 0.5 demand.
    const half = getMetrics(base);
    expect(half.trainingSpeed).toBeCloseTo(0.5, 12);
    expect(half.inferenceCompute).toBeCloseTo(0.5, 12);
    expect(half.demand).toBeCloseTo(0.5, 12);
    expect(half.overloaded).toBe(false);
    expect(half.utilization).toBeCloseTo(1, 12);

    const all = getMetrics(setTrainingShare(base, 100));
    expect(all.trainingSpeed).toBeCloseTo(1, 12);
    expect(all.inferenceCompute).toBe(0);
    expect(all.overloaded).toBe(true);
    expect(all.utilization).toBe(Number.POSITIVE_INFINITY);

    const none = getMetrics(setTrainingShare(base, 0));
    expect(none.trainingSpeed).toBe(0);
    expect(none.inferenceCompute).toBeCloseTo(1, 12);
    expect(none.overloaded).toBe(false);
    expect(none.utilization).toBeCloseTo(0.5, 12);
  });

  it("ignores the slider with no live model: training gets 100%", () => {
    let s = withBasicTutorialDone(makeGame(61));
    s.ownedDatasets = ["web"];
    s = installT1(s);
    s = setTrainingShare(s, 30);
    expect(s.trainingShare).toBe(30);
    s = startTraining(s, "nano", "web");
    const metrics = getMetrics(s);
    expect(metrics.trainingShare).toBe(1);
    expect(metrics.trainingSpeed).toBeCloseTo(1, 12);
    expect(metrics.inferenceCompute).toBe(0);
    expect(metrics.overloaded).toBe(false);
  });

  it("projects ETA, capacity, demand, and overload for any drag value without mutating state", () => {
    const s = allocatingState();
    const before = structuredClone(s);

    const p100 = getAllocationProjection(s, 100);
    expect(p100.trainingShare).toBe(1);
    expect(p100.inferenceShare).toBe(0);
    expect(p100.trainingCompute).toBeCloseTo(1, 12);
    expect(p100.inferenceCompute).toBe(0);
    expect(p100.demand).toBeCloseTo(0.5, 12);
    expect(p100.overloaded).toBe(true);
    expect(p100.etaDays).toBe(30);

    const p80 = getAllocationProjection(s, 80);
    expect(p80.trainingCompute).toBeCloseTo(0.8, 12);
    expect(p80.inferenceCompute).toBeCloseTo(0.2, 12);
    expect(p80.utilization).toBeCloseTo(2.5, 12);
    expect(p80.overloaded).toBe(true);
    expect(p80.etaDays).toBe(getEtaDays(30, 0.8));
    expect(p80.etaDays).toBe(38);

    const p50 = getAllocationProjection(s, 50);
    expect(p50.overloaded).toBe(false);
    expect(p50.utilization).toBeCloseTo(1, 12);
    expect(p50.etaDays).toBe(60);

    const p0 = getAllocationProjection(s, 0);
    expect(p0.trainingCompute).toBe(0);
    expect(p0.inferenceCompute).toBeCloseTo(1, 12);
    expect(p0.utilization).toBeCloseTo(0.5, 12);
    expect(p0.overloaded).toBe(false);
    expect(p0.etaDays).toBeNull();

    // Clamps out-of-range drag values.
    expect(getAllocationProjection(s, 140).trainingShare).toBe(1);
    expect(getAllocationProjection(s, -5).trainingShare).toBe(0);

    // Read-only preview: state is untouched.
    expect(s).toEqual(before);
  });

  it("accounts for the projected training ETA from the remaining work", () => {
    const s = allocatingState();
    const advanced = fork(s);
    advanced.activeRun!.workDone = 10; // 20 of 30 left.
    expect(getAllocationProjection(advanced, 100).etaDays).toBe(20);
    expect(getAllocationProjection(advanced, 50).etaDays).toBe(40);
    expect(getAllocationProjection(advanced, 0).etaDays).toBeNull();
    expect(getEtaDays(0, 1)).toBe(0);
  });
});

describe("100% training starves inference, and the churn is recoverable", () => {
  it("overloads inference, churns Free users 3%/day, and climbs latency", () => {
    const base = allocatingState();
    const starved = setTrainingShare(base, 100);
    const m0 = getMetrics(starved);
    expect(m0.overloaded).toBe(true);

    const d1 = tick(starved);
    expect(d1.users).toBeCloseTo(1_000 * 0.97, 8);
    expect(d1.overloadStreak).toBe(1);
    expect(d1.stats.daysOverloaded).toBe(1);
    expect(getMetrics(d1).overloaded).toBe(true);
    expect(getMetrics(d1).latencyMs).toBe(
      BALANCE.latency.overloadBaseMs + BALANCE.latency.overloadPerDayMs,
    );

    const d2 = tick(d1);
    expect(d2.users).toBeCloseTo(970 * 0.97, 8);
    expect(d2.overloadStreak).toBe(2);
    expect(getMetrics(d2).latencyMs).toBe(
      BALANCE.latency.overloadBaseMs + 2 * BALANCE.latency.overloadPerDayMs,
    );
  });

  it("recovers when the player gives compute back to inference", () => {
    let s = allocatingState();
    s = setTrainingShare(s, 100);
    s = tick(s);
    s = tick(s);
    expect(s.overloadStreak).toBe(2);
    const starvedUsers = s.users;

    const healthy = setTrainingShare(s, 0);
    const healthyMetrics = getMetrics(healthy);
    expect(healthyMetrics.overloaded).toBe(false);
    expect(healthyMetrics.inferenceCompute).toBeCloseTo(1, 12);
    expect(healthyMetrics.trainingSpeed).toBe(0);

    const recovered = tick(healthy);
    expect(recovered.overloadStreak).toBe(0);
    const cap = 10_000;
    const gain =
      Math.max(BALANCE.users.minGrowth, starvedUsers * BALANCE.users.baseGrowth) *
      (1 - starvedUsers / cap) *
      (healthy.plans.freeLimit / 20) *
      0.5; // hype 0
    expect(recovered.users).toBeCloseTo(starvedUsers + gain, 6);
    expect(recovered.users).toBeGreaterThan(starvedUsers);
    expect(getMetrics(recovered).latencyMs).toBeLessThan(
      BALANCE.latency.overloadBaseMs,
    );
    // Training does not progress at 0% (the run is paused, not cancelled).
    expect(recovered.activeRun?.workDone).toBe(s.activeRun?.workDone);
    // No lingering disappointment or debt penalty.
    expect(recovered.disappointment.daysLeft).toBe(0);
    expect(recovered.bridgeUsed).toBe(false);
  });

  it("a share above demand keeps inference healthy and still trains", () => {
    const s = setTrainingShare(allocatingState(), 50);
    const next = tick(s);
    expect(next.overloadStreak).toBe(0);
    expect(next.users).toBeGreaterThan(1_000);
    expect(next.activeRun!.workDone).toBeGreaterThan(0);
  });
});
