import { describe, expect, it } from "vitest";
import {
  acquireDataset,
  buildLossSeries,
  buyGpu,
  getMetrics,
  getPreRunSummary,
  getScoreBasePart,
  installGpu,
  isDatasetOwned,
  isModelUnlocked,
  lossAtProgress,
  markModelRevealed,
  releaseModel,
  resolveDecision,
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

function fastRack(seed = 42): GameState {
  let s = makeGame(seed);
  s.cash = 30_000;
  s = buyGpu(s, "t2");
  s = buyGpu(s, "t2");
  s = installGpu(s); // starter T1
  s = installGpu(s); // T2
  s = installGpu(s); // T2 → 8 raw compute, 1.55 kW, 76.5°C
  s = acquireDataset(s, "web");
  return s;
}

function pendingRun(kind: "lossSpike" | "dirtyData"): GameState {
  let s = fastRack();
  s = startTraining(s, "nano", "web");
  const run = s.activeRun!;
  run.pendingDecision = { index: 0, kind };
  run.decisionsTriggered = 1;
  s.events = s.events.filter((event) => event.type !== "training_decision");
  return s;
}

function driveToDecision(state: GameState): GameState {
  let s = state;
  for (let i = 0; i < 100; i += 1) {
    if (s.activeRun?.pendingDecision) return s;
    if (!s.activeRun) return s;
    s = tick(s);
  }
  throw new Error("Training never reached a decision");
}

describe("datasets and pre-run summary", () => {
  it("charges a dataset once and completes the data tutorial step", () => {
    let s = installGpu(makeGame(1));
    expect(s.tutorial.active).toBe("data");

    s = acquireDataset(s, "web");
    expect(s.cash).toBe(20_000);
    expect(isDatasetOwned(s, "web")).toBe(true);
    expect(s.tutorial.active).toBe("train");
    expect(s.tutorial.completed).toContain("data");
    expect(acquireDataset(s, "web")).toBe(s);

    s = acquireDataset(s, "licensed");
    expect(s.cash).toBe(12_000);
    expect(isDatasetOwned(s, "licensed")).toBe(true);
    expect(acquireDataset(s, "licensed")).toBe(s);

    const broke = { ...fork(s), cash: 1_000 };
    expect(acquireDataset(broke, "curated")).toBe(broke);
  });

  it("shows score range, ETA, speed, and projected power cost before a run", () => {
    let s = installGpu(makeGame(1));
    s = acquireDataset(s, "web");
    const summary = getPreRunSummary(s, "nano", "web");

    expect(getScoreBasePart("nano", "web")).toBeCloseTo(17.5, 10);
    expect(summary.low).toBeCloseTo(14.5, 10);
    expect(summary.high).toBeCloseTo(20.5, 10);
    expect(summary.trainingSpeed).toBeCloseTo(1, 10);
    expect(summary.etaDays).toBe(30);
    expect(summary.electricityCost).toBeCloseTo(30 * 0.84, 8);
    expect(summary.withLiveModel).toBe(false);

    // With a live model, training only gets 50% of compute.
    const withLive = addModel(s, makeModelRecord(s, "nano", "live", { score: 20 }));
    const split = getPreRunSummary(withLive, "nano", "web");
    expect(split.trainingSpeed).toBeCloseTo(0.5, 10);
    expect(split.etaDays).toBe(60);
    expect(split.electricityCost).toBeCloseTo(60 * 0.84, 8);
    expect(split.withLiveModel).toBe(true);

    // No compute → no ETA and no cost estimate.
    const dead = fork(s);
    dead.rack.breakerOn = false;
    const stalled = getPreRunSummary(dead, "nano", "web");
    expect(stalled.etaDays).toBeNull();
    expect(stalled.electricityCost).toBeNull();
  });

  it("gives the quality lift in the score formula", () => {
    expect(getScoreBasePart("nano", "curated")).toBeCloseTo(25 * 0.825, 10);
    expect(getScoreBasePart("nano", "licensed")).toBeCloseTo(25 * 0.95, 10);
    expect(getScoreBasePart("small", "licensed")).toBeCloseTo(45 * 0.95, 10);
    expect(getScoreBasePart("medium", "licensed")).toBeCloseTo(65 * 0.95, 10);
  });
});

describe("training run and decisions", () => {
  it("rejects locked models, unowned data, and a second run", () => {
    let s = installGpu(makeGame(1));
    s = acquireDataset(s, "web");
    expect(startTraining(s, "small", "web")).toBe(s);
    expect(startTraining(s, "nano", "licensed")).toBe(s);

    const started = startTraining(s, "nano", "web");
    expect(started).not.toBe(s);
    expect(started.activeRun?.modelId).toBe("nano");
    expect(started.tutorial.completed).toContain("train");
    expect(startTraining(started, "nano", "web")).toBe(started);
  });

  it("schedules exactly two decisions in the 20–80% range and pauses for each one", () => {
    let s = fastRack();
    s = startTraining(s, "nano", "web");
    const thresholds = [...s.activeRun!.decisionThresholds];
    expect(thresholds[0]).toBeGreaterThanOrEqual(0.2);
    expect(thresholds[0]).toBeLessThanOrEqual(0.45);
    expect(thresholds[1]).toBeGreaterThanOrEqual(0.55);
    expect(thresholds[1]).toBeLessThanOrEqual(0.8);
    expect(thresholds[1]).toBeGreaterThan(thresholds[0]);

    const seenKinds: string[] = [];
    let workTotalAfterDecisions = 0;

    for (let guard = 0; guard < 200 && s.activeRun; guard += 1) {
      if (s.activeRun.pendingDecision) {
        const pending = s.activeRun.pendingDecision;
        seenKinds.push(pending.kind);

        // The game is frozen while a decision is open.
        const dayBefore = s.day;
        expect(tick(s)).toBe(s);
        expect(s.day).toBe(dayBefore);

        if (pending.kind === "lossSpike") {
          s = resolveDecision(s, "rollback");
        } else {
          s = resolveDecision(s, "ignore");
        }
        workTotalAfterDecisions = s.activeRun!.workTotal;
        expect(s.activeRun!.pendingDecision).toBeNull();
        continue;
      }
      s = tick(s);
    }

    expect(seenKinds).toEqual(["lossSpike", "dirtyData"]);
    expect(s.activeRun).toBeNull();
    expect(s.lastRun?.completedDay).toBe(s.day);

    // Rollback adds 10% work once: 30 → 33.
    expect(workTotalAfterDecisions).toBe(33);
    expect(s.lastRun!.completedDay).toBeGreaterThan(4);

    const model = s.models[0];
    expect(model.status).toBe("trained");
    expect(model.revealed).toBe(false);
    expect(s.stats.totalTrained).toBe(1);

    // Score = base + modifiers + random(-3, 3). Base is 17.5, ignore is -3.
    expect(model.score).toBeGreaterThanOrEqual(11.5 - 0.05);
    expect(model.score).toBeLessThanOrEqual(17.5 + 0.05);
    expect(Math.abs(model.score - 14.5)).toBeLessThanOrEqual(3.05);

    const { chat, code, reasoning } = model.categoryScores;
    expect((chat + code + reasoning) / 3).toBeCloseTo(model.score, 1);
    expect(model.userCap).toBe(
      Math.round(model.score * model.score * 10 * 1.2),
    );
    expect(model.inferenceWeight).toBe(1);

    // Training completion makes the release step eligible.
    expect(s.tutorial.active).toBe("release");

    const revealed = markModelRevealed(s, model.id);
    expect(revealed.models[0].revealed).toBe(true);
    expect(markModelRevealed(revealed, model.id)).toBe(revealed);
  });

  it("rolls back +10% work with no score risk", () => {
    const s = resolveDecision(pendingRun("lossSpike"), "rollback");
    expect(s.activeRun!.workTotal).toBe(33);
    expect(s.activeRun!.scoreModifier).toBe(0);
    expect(s.activeRun!.pendingDecision).toBeNull();
    expect(s.notices.at(-1)?.key).toBe("decision.rollback");
  });

  it("pushes through a loss spike with a 50% chance of −6 score", () => {
    const base = pendingRun("lossSpike");
    let hits = 0;
    const trials = 200;
    for (let seed = 1; seed <= trials; seed += 1) {
      const s = resolveDecision({ ...fork(base), seed, rngCounter: 0 }, "continue");
      const modifier = s.activeRun!.scoreModifier;
      expect([0, -6]).toContain(modifier);
      if (modifier === -6) hits += 1;
      expect(s.notices.at(-1)?.key).toBe(
        modifier === -6 ? "decision.continueHit" : "decision.continueSafe",
      );
    }
    expect(hits).toBeGreaterThan(75);
    expect(hits).toBeLessThan(125);
  });

  it("cleans dirty data for +15% work and +4 score", () => {
    const s = resolveDecision(pendingRun("dirtyData"), "clean");
    expect(s.activeRun!.workTotal).toBe(35);
    expect(s.activeRun!.scoreModifier).toBe(4);
    expect(s.activeRun!.pendingDecision).toBeNull();
    expect(s.notices.at(-1)?.key).toBe("decision.clean");
  });

  it("ignores dirty data for −3 score", () => {
    const s = resolveDecision(pendingRun("dirtyData"), "ignore");
    expect(s.activeRun!.workTotal).toBe(30);
    expect(s.activeRun!.scoreModifier).toBe(-3);
    expect(s.notices.at(-1)?.key).toBe("decision.ignore");
  });

  it("rejects a choice that does not match the pending decision", () => {
    const s = pendingRun("lossSpike");
    expect(resolveDecision(s, "clean")).toBe(s);
    expect(resolveDecision(s, "ignore")).toBe(s);
  });

  it("fires the first decision only after its threshold is reached", () => {
    let s = fastRack();
    s = startTraining(s, "nano", "web");
    const thresholdWork =
      s.activeRun!.decisionThresholds[0] * s.activeRun!.workTotal;
    const first = tick(s);
    expect(first.activeRun!.pendingDecision).toBeNull();
    expect(first.activeRun!.workDone).toBeLessThanOrEqual(thresholdWork + 1e-9);

    const atDecision = driveToDecision(first);
    expect(atDecision.activeRun!.pendingDecision?.kind).toBe("lossSpike");
    expect(atDecision.activeRun!.workDone).toBeCloseTo(
      atDecision.activeRun!.decisionThresholds[0] * atDecision.activeRun!.workTotal,
      8,
    );
  });

  it("stops progressing training while the rack has no compute", () => {
    let s = installGpu(makeGame(3));
    s = acquireDataset(s, "web");
    s = startTraining(s, "nano", "web");
    const off = fork(s);
    off.rack.gpus[0].enabled = false;
    for (let i = 0; i < 5; i += 1) {
      const next = tick(off);
      expect(next.activeRun!.workDone).toBe(0);
    }
  });
});

describe("compute split and loss curve", () => {
  it("splits compute 50/50 only while training and serving a live model", () => {
    let s = fastRack(); // raw compute 8, no live model
    s = withBasicTutorialDone(s);

    // Idle: neither training nor inference gets compute.
    expect(getMetrics(s)).toMatchObject({
      effectiveCompute: 8,
      trainingSpeed: 0,
      inferenceCompute: 0,
      demand: 0,
    });

    // Training without a live model: all compute goes to training.
    let trainingOnly = startTraining(s, "nano", "web");
    expect(getMetrics(trainingOnly).trainingSpeed).toBeCloseTo(8, 8);
    expect(getMetrics(trainingOnly).inferenceCompute).toBe(0);

    // Live model, no training: all compute goes to inference.
    const servingOnly = addModel(
      withBasicTutorialDone(fastRack()),
      makeModelRecord(s, "small", "live", { score: 37 }),
    );
    servingOnly.users = 2_000;
    const serveMetrics = getMetrics(servingOnly);
    expect(serveMetrics.inferenceCompute).toBeCloseTo(8, 8);
    expect(serveMetrics.trainingSpeed).toBe(0);
    expect(serveMetrics.demand).toBeCloseTo(3, 10);
    expect(serveMetrics.overloaded).toBe(false);

    // Both at once: 50/50.
    trainingOnly = addModel(trainingOnly, makeModelRecord(s, "small", "live", { score: 37 }));
    trainingOnly.users = 2_000;
    const both = getMetrics(trainingOnly);
    expect(both.trainingSpeed).toBeCloseTo(4, 8);
    expect(both.inferenceCompute).toBeCloseTo(4, 8);
    expect(both.demand).toBeCloseTo(3, 10);
    expect(both.overloaded).toBe(false);
  });

  it("builds a deterministic, finite loss curve that ends at current progress", () => {
    let s = fastRack();
    s = startTraining(s, "nano", "web");
    const run = s.activeRun!;
    run.workDone = 15;

    const a = buildLossSeries(run, s.seed);
    const b = buildLossSeries(run, s.seed);
    expect(a).toEqual(b);
    expect(a.at(-1)!.progress).toBeCloseTo(0.5, 10);
    expect(a.every((point) => Number.isFinite(point.loss) && point.loss > 0)).toBe(true);

    expect(lossAtProgress(run, s.seed, 0)).toBeGreaterThan(
      lossAtProgress(run, s.seed, 1),
    );
    // A licensed dataset starts from a lower loss than a web dump.
    expect(
      lossAtProgress({ ...run, datasetId: "licensed" }, s.seed, 0),
    ).toBeLessThan(lossAtProgress({ ...run, datasetId: "web" }, s.seed, 0));
  });
});

describe("model unlock chain", () => {
  it("unlocks Small after Nano is released, and Medium after Small is released", () => {
    let s = withBasicTutorialDone(makeGame(8));
    const nano = makeModelRecord(s, "nano", "trained", { revealed: true });
    const small = makeModelRecord(s, "small", "trained", { revealed: true });
    s = addModel(addModel(s, nano), small);

    expect(isModelUnlocked(s, "nano")).toBe(true);
    expect(isModelUnlocked(s, "small")).toBe(false);
    expect(isModelUnlocked(s, "medium")).toBe(false);

    s = releaseModel(s, nano.id);
    expect(isModelUnlocked(s, "small")).toBe(true);
    expect(isModelUnlocked(s, "medium")).toBe(false);

    s = releaseModel(s, small.id);
    expect(isModelUnlocked(s, "medium")).toBe(true);
  });
});
