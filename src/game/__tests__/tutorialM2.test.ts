import { describe, expect, it } from "vitest";
import { getModelTier } from "../../data/models";
import {
  getMetrics,
  getPlanEconomy,
  getUnlockedPanels,
  isPanelUnlocked,
  isPricingUnlocked,
  releaseModel,
  setTrainingShare,
  skipTutorialStep,
  startTraining,
  tick,
  type GameState,
  type TutorialStepId,
} from "../index";
import {
  addModel,
  fork,
  makeGame,
  makeModelRecord,
} from "./testUtils";

const BASE_STEPS: TutorialStepId[] = [
  "install",
  "data",
  "train",
  "release",
];

function done(
  state: GameState,
  steps: TutorialStepId[] = BASE_STEPS,
): GameState {
  const s = fork(state);
  s.tutorial = {
    active: null,
    completed: [...steps],
    disabled: false,
  };
  return s;
}

function installT1(state: GameState): GameState {
  const s = fork(state);
  s.rack.gpus.push({ id: "gpu-test-1", tier: "t1", enabled: true, slot: 0 });
  return s;
}

describe("M2 tutorial triggers", () => {
  it("1,000 users unlocks Plus and shows 'Time to charge money.'", () => {
    const s = done(makeGame(71));
    s.users = 1_000;
    const next = tick(s);
    expect(next.plansUnlocked).toBe(true);
    expect(next.tutorial.active).toBe("plus");
    expect(isPricingUnlocked(next)).toBe(true);
    expect(getUnlockedPanels(next)).toContain("pricing");
    expect(next.notices.at(-1)?.key).not.toBe("tutorial.plus");
  });

  it("5,000 users shows 'Power users want more. Open Pro.'", () => {
    const s = done(makeGame(71), [...BASE_STEPS, "plus"]);
    s.users = 5_000;
    s.stats.peakUsers = 5_000;
    const next = tick(s);
    expect(next.tutorial.active).toBe("pro");
    expect(isPanelUnlocked(next, "pricing")).toBe(true);
  });

  it("an API-capable flagship shows 'Developers want an API.'", () => {
    let s = done(makeGame(71), [...BASE_STEPS, "plus", "pro"]);
    // One T1 covers the tiny auto-growth of the first day, so the older
    // overload tip stays quiet.
    s = installT1(s);
    s = addModel(
      s,
      makeModelRecord(s, "small", "live", { score: 45, userCap: 50_000 }),
    );
    s.hype = 40;
    s.users = 0;
    const next = tick(s);
    // Hype decayed to 37, still above the 30 threshold.
    expect(next.hype).toBe(37);
    expect(next.tutorial.active).toBe("api");
    expect(isPricingUnlocked(next)).toBe(true);
    expect(isPanelUnlocked(next, "pricing")).toBe(true);
    expect(getUnlockedPanels(next)).toContain("pricing");
  });

  it("GPU load above 80% during a run with a live model shows 'Inference is fighting training.'", () => {
    let s = done(makeGame(71), [
      ...BASE_STEPS,
      "momentum",
      "plus",
      "pro",
      "api",
    ]);
    s = installT1(s);
    s = addModel(
      s,
      makeModelRecord(s, "nano", "live", { score: 45, userCap: 10_000 }),
    );
    s.ownedDatasets = ["web"];
    s.users = 1_000;
    s = startTraining(s, "nano", "web");
    expect(s.trainingShare).toBe(50);
    const next = tick(s);
    expect(next.tutorial.active).toBe("contention");
    // Recoverable: giving compute back to inference fixes the overload.
    const relieved = tick(setTrainingShare(next, 20));
    expect(getMetrics(relieved).overloaded).toBe(false);
    expect(getMetrics(relieved).utilization).toBeLessThan(0.8);
    // The once-only tip can be skipped and stays done.
    const skipped = skipTutorialStep(next);
    expect(skipped.tutorial.completed).toContain("contention");
    expect(tick(setTrainingShare(skipped, 20)).tutorial.active).not.toBe(
      "contention",
    );
  });

  it("the first release success shows 'Big momentum. Announce the next model.'", () => {
    const base = done(makeGame(71));
    const withModel = addModel(
      base,
      makeModelRecord(base, "nano", "trained", { score: 25 }),
    );
    const released = releaseModel(withModel, withModel.models[0].id);
    expect(released.stats.releases).toBe(1);
    expect(released.tutorial.active).toBe("momentum");
  });

  it("serving cost above 40% of revenue shows 'Old models can get a lightweight version.'", () => {
    let s = done(makeGame(71), [
      ...BASE_STEPS,
      "momentum",
      "plus",
      "pro",
      "api",
    ]);
    const flagship = makeModelRecord(s, "small", "live", {
      id: "flagship",
      score: 50,
      userCap: 50_000,
    });
    s = addModel(s, flagship);
    s = addModel(
      s,
      makeModelRecord(s, "small", "mini", {
        id: "mini-1",
        score: 40,
        inferenceWeight:
          getModelTier("small").inferenceWeight / 4,
        distilledFrom: "flagship",
        userCap: 20_000,
      }),
    );
    // Three T2 GPUs with liquid cooling: 10.5 compute, so 8,000 users on the
    // mini are served comfortably and do not trip the older overload tip.
    s.rack.gpus = [0, 1, 2].map((slot) => ({
      id: `gpu-t2-${slot}`,
      tier: "t2",
      enabled: true,
      slot,
    }));
    s.rack.cooling = "crac";
    s.users = 8_000;
    s.cash = 100_000;
    s.plansUnlocked = true;
    s.plans.plusUsers = 50;
    s.plans.proUsers = 0;
    s.plans.apiCustomers = 0;
    const before = getPlanEconomy(s);
    expect(before.servingCostRatio).toBeGreaterThan(0.4);

    const next = tick(s);
    expect(getMetrics(next).overloaded).toBe(false);
    expect(next.tutorial.active).toBe("distill");

    // With plenty of paid revenue the tip stays off.
    const rich = fork(s);
    rich.stats.peakUsers = 5_000;
    rich.stats.apiUnlocked = true;
    rich.hype = 50;
    rich.plans.proUsers = 600;
    rich.plans.apiCustomers = 400;
    const richEconomy = getPlanEconomy(rich);
    expect(richEconomy.servingCostRatio).toBeLessThan(0.4);
    const richDone = done(rich, [
      ...BASE_STEPS,
      "momentum",
      "plus",
      "pro",
      "api",
    ]);
    expect(tick(richDone).tutorial.active).toBeNull();
  });

  it("one-time tips stay done after skip and never re-trigger", () => {
    const s = done(makeGame(71));
    s.users = 1_000;
    const withTip = tick(s);
    expect(withTip.tutorial.active).toBe("plus");

    const skipped = skipTutorialStep(withTip);
    expect(skipped.tutorial.completed).toContain("plus");
    expect(skipped.tutorial.active).toBeNull();

    const later = tick(skipped);
    expect(later.plansUnlocked).toBe(true);
    expect(later.tutorial.active).toBeNull();
    expect(later.tutorial.completed).toContain("plus");
  });
});
