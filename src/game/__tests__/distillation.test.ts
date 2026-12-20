import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import { getCity } from "../../data/cities";
import { getModelTier } from "../../data/models";
import { PLAN_ECONOMY } from "../../data/plans";
import {
  deprecateModel,
  distillModel,
  getComputeDrain,
  getFreeServingModel,
  getIdleModels,
  getLiveModel,
  getMetrics,
  getPlanEconomy,
  getUserCap,
  setFreeServingModel,
  setProFlagship,
  setTrainingShare,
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

function baseState(): GameState {
  const s = withBasicTutorialDone(makeGame(31));
  s.cash = 500_000;
  s.ownedDatasets = ["web"];
  return s;
}

/** Live Small flagship plus an idle retired Nano that can be deprecated. */
function fleetState(): GameState {
  let s = baseState();
  s = addModel(s, makeModelRecord(s, "nano", "retired", { id: "old-nano" }));
  s = addModel(
    s,
    makeModelRecord(s, "small", "live", {
      id: "flagship",
      score: 50,
      userCap: 50_000,
    }),
  );
  return s;
}

function addMiniFromFlagship(state: GameState): GameState {
  const flagship = getLiveModel(state)!;
  return addModel(
    state,
    makeModelRecord(state, "small", "mini", {
      id: "mini-1",
      score: 40,
      inferenceWeight: flagship.inferenceWeight / 4,
      distilledFrom: flagship.id,
      userCap: Math.round(getUserCap(40, getCity("jakarta").market)),
    }),
  );
}

function installT1(state: GameState): GameState {
  const s = fork(state);
  s.rack.gpus.push({ id: "gpu-test-1", tier: "t1", enabled: true, slot: 0 });
  return s;
}

describe("distillation runs", () => {
  it("uses 10% of the source tier's work and runs through the training queue with no decisions", () => {
    const s = fleetState();
    expect(distillModel(s, "flagship").activeRun?.kind).toBe("distill");
    const started = distillModel(s, "flagship");
    expect(started.activeRun).not.toBeNull();
    expect(started.activeRun!.kind).toBe("distill");
    expect(started.activeRun!.distillFrom).toBe("flagship");
    expect(started.activeRun!.workTotal).toBe(
      Math.ceil(getModelTier("small").work * 0.1),
    );
    expect(started.activeRun!.workTotal).toBe(15);
    expect(started.activeRun!.decisionKinds).toEqual([]);
    expect(started.activeRun!.decisionThresholds).toEqual([]);
    expect(started.notices.at(-1)?.key).toBe("distill.started");
  });

  it("completes a mini: weight /4, score x0.8, revealed, no decisions", () => {
    let s = installT1(fleetState());
    s = setTrainingShare(s, 100);
    s = distillModel(s, "flagship");
    expect(s.activeRun!.workTotal).toBe(15);
    for (let day = 0; day < 20 && s.activeRun; day += 1) {
      s = tick(s);
    }
    expect(s.activeRun).toBeNull();
    const mini = s.models.find((model) => model.status === "mini")!;
    expect(mini).toBeDefined();
    expect(mini.distilledFrom).toBe("flagship");
    expect(mini.tierId).toBe("small");
    expect(mini.datasetId).toBe("web");
    expect(mini.score).toBeCloseTo(40, 10);
    expect(mini.categoryScores.chat).toBeCloseTo(40, 10);
    expect(mini.inferenceWeight).toBeCloseTo(
      getModelTier("small").inferenceWeight / BALANCE.distillation.weightDivisor,
      12,
    );
    expect(mini.inferenceWeight).toBeCloseTo(0.75, 12);
    expect(mini.revealed).toBe(true);
    expect(mini.status).toBe("mini");
    expect(mini.deprecated).toBeFalsy();
    expect(mini.userCap).toBe(
      Math.round(getUserCap(40, getCity("jakarta").market)),
    );
    expect(s.stats.distillations).toBe(1);
    expect(s.stats.totalTrained).toBe(1);
    expect(s.lastRun?.kind).toBe("distill");
    expect(s.notices.some((notice) => notice.key === "distill.completed")).toBe(
      true,
    );
  });

  it("refuses a second mini from the same source, trained models, minis, and deprecated sources", () => {
    const s = fleetState();
    const once = distillModel(s, "flagship");
    // A run is already active.
    expect(distillModel(once, "old-nano")).toBe(once);

    const withMini = distillModel(addMiniFromFlagship(s), "flagship");
    expect(withMini.activeRun).toBeNull();

    const deprecated = fork(s);
    deprecated.models[0].deprecated = true;
    expect(distillModel(deprecated, "old-nano")).toBe(deprecated);

    const trained = addModel(
      s,
      makeModelRecord(s, "nano", "trained", { id: "unreleased" }),
    );
    expect(distillModel(trained, "unreleased")).toBe(trained);
    // Missing source is a no-op.
    expect(distillModel(s, "nope")).toBe(s);
  });

  it("completes a mini's 10% work in about a tenth of the parent run", () => {
    let s = installT1(fleetState());
    s = setTrainingShare(s, 100);
    s = distillModel(s, "flagship");
    let days = 0;
    while (s.activeRun && days < 100) {
      s = tick(s);
      days += 1;
    }
    expect(days).toBe(15);
  });
});

describe("serving assignment", () => {
  it("auto-serves Free with the best mini from the flagship, else the flagship", () => {
    const s = fleetState();
    expect(getFreeServingModel(s)?.id).toBe("flagship");
    const withMini = addMiniFromFlagship(s);
    expect(getFreeServingModel(withMini)?.id).toBe("mini-1");
    // Minis from an older model do not count for the current flagship.
    const withOldMini = addModel(
      s,
      makeModelRecord(s, "nano", "mini", {
        id: "old-mini",
        score: 20,
        inferenceWeight: 0.25,
        distilledFrom: "old-nano",
      }),
    );
    expect(getFreeServingModel(withOldMini)?.id).toBe("flagship");
  });

  it("lets the player explicitly pick a released, non-deprecated model", () => {
    const s = addMiniFromFlagship(fleetState());
    const explicitFlagship = setFreeServingModel(s, "flagship");
    expect(explicitFlagship.freeServingModelId).toBe("flagship");
    expect(getFreeServingModel(explicitFlagship)?.id).toBe("flagship");
    const explicitOld = setFreeServingModel(s, "old-nano");
    expect(getFreeServingModel(explicitOld)?.id).toBe("old-nano");
    // Null returns to auto.
    const auto = setFreeServingModel(explicitFlagship, null);
    expect(auto.freeServingModelId).toBeNull();
    expect(getFreeServingModel(auto)?.id).toBe("mini-1");
    // A deprecated or trained model is rejected.
    const deprecated = fork(s);
    deprecated.models.find((m) => m.id === "old-nano")!.deprecated = true;
    expect(setFreeServingModel(deprecated, "old-nano")).toBe(deprecated);
    expect(setFreeServingModel(s, "missing")).toBe(s);
    const explicitMini = setFreeServingModel(s, "mini-1");
    expect(explicitMini.freeServingModelId).toBe("mini-1");
    expect(getFreeServingModel(explicitMini)?.id).toBe("mini-1");
  });
});

describe("serving cost and compute drain", () => {
  it("measurably cuts Free serving cost with a mini, and reports the flagship 'before' cost", () => {
    const clean = fleetState();
    clean.users = 10_000;
    clean.plansUnlocked = true;
    clean.stats.peakUsers = 5_000;
    clean.plans.plusUsers = 200;
    clean.plans.proUsers = 30;
    clean.plans.apiCustomers = 40;
    clean.hype = 40;
    const before = getPlanEconomy(clean);
    const after = getPlanEconomy(addMiniFromFlagship(clean));

    expect(before.freeServingWeight).toBe(3);
    expect(after.freeServingWeight).toBeCloseTo(0.75, 12);
    expect(after.lines.free.computeDemand).toBeCloseTo(
      before.lines.free.computeDemand / 4,
      12,
    );
    expect(after.lines.free.dailyComputeCost).toBeLessThan(
      before.lines.free.dailyComputeCost,
    );
    // Before/after: the flagship cost shown on the Free card is what the
    // plan would pay if it served the flagship.
    expect(after.flagshipServingCost).toBeCloseTo(
      before.lines.free.dailyComputeCost,
      8,
    );
    expect(after.servingCost).toBeLessThan(after.flagshipServingCost * 0.5);
    const rate = PLAN_ECONOMY.computeCostPerUnitPerDay;
    expect(after.flagshipServingCost - after.servingCost).toBeGreaterThan(
      rate * 5,
    );
    // Paid plans keep using the flagship regardless of who serves Free.
    expect(after.lines.plus.computeDemand).toBeCloseTo(
      before.lines.plus.computeDemand,
      12,
    );
    expect(after.lines.api.computeDemand).toBeCloseTo(
      before.lines.api.computeDemand,
      12,
    );
    // Pro can opt into the Free serving model to cut its compute.
    const proOnFree = getPlanEconomy(
      setProFlagship(addMiniFromFlagship(clean), false),
    );
    expect(proOnFree.lines.pro.computeDemand).toBeCloseTo(
      before.lines.pro.computeDemand / 4,
      12,
    );
    expect(getPlanEconomy(clean).servingCost).toBe(before.servingCost);
    expect(getPlanEconomy(clean).freeServingWeight).toBe(3);
  });

  it("drains 0.25 compute per idle non-deprecated model from inference capacity", () => {
    const s = installT1(fleetState());
    expect(getIdleModels(s).map((model) => model.id)).toEqual(["old-nano"]);
    expect(getComputeDrain(s)).toBe(0.25);
    expect(getMetrics(s).inferenceCompute).toBeCloseTo(0.75, 12);
    expect(getMetrics(s).inferenceCompute).toBeCloseTo(
      getMetrics(s).effectiveCompute - 0.25,
      12,
    );

    // A serving mini does not drain.
    const served = addMiniFromFlagship(s);
    expect(getIdleModels(served).map((model) => model.id)).toEqual(["old-nano"]);
    expect(getComputeDrain(served)).toBe(0.25);

    // Explicitly serving the flagship makes the mini idle too.
    const flagshipServes = setFreeServingModel(served, "flagship");
    expect(getIdleModels(flagshipServes).map((model) => model.id).sort()).toEqual(
      ["mini-1", "old-nano"],
    );
    expect(getComputeDrain(flagshipServes)).toBe(0.5);
    expect(getMetrics(flagshipServes).inferenceCompute).toBeCloseTo(0.5, 12);
  });

  it("deprecating an idle retired model stops its drain", () => {
    const s = installT1(fleetState());
    const deprecated = deprecateModel(s, "old-nano");
    expect(deprecated.models.find((m) => m.id === "old-nano")?.deprecated).toBe(
      true,
    );
    expect(deprecated.models.find((m) => m.id === "old-nano")?.deprecatedDay).toBe(
      s.day,
    );
    expect(getComputeDrain(deprecated)).toBe(0);
    expect(getIdleModels(deprecated)).toEqual([]);
    expect(getMetrics(deprecated).inferenceCompute).toBeCloseTo(1, 12);
    expect(deprecated.users).toBe(s.users);
    expect(deprecated.notices.at(-1)?.key).toBe("models.deprecated");
  });

  it("refuses to deprecate the flagship or a trained model", () => {
    const s = fleetState();
    expect(deprecateModel(s, "flagship")).toBe(s);
    const trained = addModel(
      s,
      makeModelRecord(s, "nano", "trained", { id: "draft" }),
    );
    expect(deprecateModel(trained, "draft")).toBe(trained);
    const deprecated = deprecateModel(s, "old-nano");
    expect(deprecateModel(deprecated, "old-nano")).toBe(deprecated);
    expect(deprecateModel(s, "missing")).toBe(s);
  });

  it("retiring a serving model requires reassignment first, then churns 5% once and costs trust", () => {
    let s = fleetState();
    s = addMiniFromFlagship(s);
    // Retired Nano serves Free explicitly.
    s = setFreeServingModel(s, "old-nano");
    expect(getFreeServingModel(s)?.id).toBe("old-nano");
    s.users = 1_000;
    const trustBefore = s.trust;
    // M3: a serving model must be reassigned before it can be retired.
    expect(deprecateModel(s, "old-nano")).toBe(s);

    // Reassign Free to the mini first, then retire the old Nano.
    const reassigned = setFreeServingModel(s, "mini-1");
    expect(reassigned.freeServingModelId).toBe("mini-1");
    const next = deprecateModel(reassigned, "old-nano");
    expect(next.models.find((m) => m.id === "old-nano")?.deprecated).toBe(true);
    expect(next.freeServingModelId).toBe("mini-1");
    expect(getFreeServingModel(next)?.id).toBe("mini-1");
    expect(next.users).toBeCloseTo(950, 10);
    expect(next.trust).toBeCloseTo(trustBefore - 5, 10);
    expect(next.stats.releases).toBe(0);
    expect(next.notices.some((n) => n.key === "models.deprecateChurn")).toBe(
      true,
    );
    // Reassigning to the mini means it no longer drains.
    expect(getComputeDrain(next)).toBe(0);
    expect(getLiveModel(next)?.id).toBe("flagship");
  });
});
