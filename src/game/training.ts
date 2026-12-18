import { BALANCE } from "../data/balance";
import { getDataset } from "../data/datasets";
import { getModelTier } from "../data/models";
import { getMetrics, getProjectedTrainingSpeed } from "./derived";
import { EPSILON, hashString, nextInt, randomAt } from "./rng";
import type {
  CategoryId,
  DatasetId,
  GameState,
  ModelId,
  TrainingRun,
} from "./types";

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Base part of the score formula, before decisions and random swing. */
export function getScoreBasePart(modelId: ModelId, datasetId: DatasetId): number {
  const tier = getModelTier(modelId);
  const dataset = getDataset(datasetId);
  return tier.baseScore * (0.5 + dataset.quality / 200);
}

/** Projected score range from random swing alone: base ± 3. */
function getProjectedScoreRange(
  modelId: ModelId,
  datasetId: DatasetId,
): { low: number; high: number } {
  const base = getScoreBasePart(modelId, datasetId);
  return {
    low: round1(base - BALANCE.training.randomScoreSwing),
    high: round1(base + BALANCE.training.randomScoreSwing),
  };
}

export function getEtaDays(remainingWork: number, speed: number): number | null {
  if (speed <= EPSILON) return null;
  if (remainingWork <= EPSILON) return 0;
  return Math.max(1, Math.ceil(remainingWork / speed - EPSILON));
}

export interface PreRunSummary {
  modelId: ModelId;
  datasetId: DatasetId;
  quality: number;
  workTotal: number;
  low: number;
  high: number;
  trainingSpeed: number;
  etaDays: number | null;
  electricityCost: number | null;
  withLiveModel: boolean;
}

export function getPreRunSummary(
  state: GameState,
  modelId: ModelId,
  datasetId: DatasetId,
): PreRunSummary {
  const tier = getModelTier(modelId);
  const dataset = getDataset(datasetId);
  const metrics = getMetrics(state);
  const range = getProjectedScoreRange(modelId, datasetId);
  const trainingSpeed = getProjectedTrainingSpeed(state);
  const etaDays = getEtaDays(tier.work, trainingSpeed);
  const electricityCost =
    etaDays === null ? null : round2(etaDays * metrics.dailyElectricityCost);

  return {
    modelId,
    datasetId,
    quality: dataset.quality,
    workTotal: tier.work,
    low: range.low,
    high: range.high,
    trainingSpeed,
    etaDays,
    electricityCost,
    withLiveModel: Boolean(metrics.liveModel),
  };
}

export interface AllocationProjection {
  trainingShare: number;
  inferenceShare: number;
  trainingCompute: number;
  inferenceCompute: number;
  demand: number;
  utilization: number;
  overloaded: boolean;
  etaDays: number | null;
}

/**
 * What the split would look like at a given training share (0–100), without
 * changing state. Used for live slider projections.
 */
export function getAllocationProjection(
  state: GameState,
  sharePct: number,
): AllocationProjection {
  const metrics = getMetrics(state);
  const clamped = Math.min(100, Math.max(0, sharePct));
  const trainingShare = metrics.isTraining
    ? metrics.liveModel
      ? clamped / 100
      : 1
    : 0;
  const inferenceShare = metrics.liveModel
    ? metrics.isTraining
      ? 1 - trainingShare
      : 1
    : 0;
  const trainingCompute = metrics.effectiveCompute * trainingShare;
  const inferenceCompute = Math.max(
    0,
    metrics.effectiveCompute * inferenceShare - metrics.drain,
  );
  const remaining = state.activeRun
    ? Math.max(0, state.activeRun.workTotal - state.activeRun.workDone)
    : 0;
  const etaDays = state.activeRun
    ? getEtaDays(remaining, trainingCompute)
    : null;
  const overloaded = metrics.demand > inferenceCompute + EPSILON;
  let utilization = 0;
  if (metrics.demand > EPSILON) {
    utilization =
      inferenceCompute <= EPSILON
        ? Number.POSITIVE_INFINITY
        : metrics.demand / inferenceCompute;
  }
  return {
    trainingShare,
    inferenceShare,
    trainingCompute,
    inferenceCompute,
    demand: metrics.demand,
    utilization,
    overloaded,
    etaDays,
  };
}

/** Deterministic render-only loss curve for a training run. */
export function lossAtProgress(
  run: Pick<TrainingRun, "id" | "startedDay" | "datasetId">,
  seed: number,
  progress: number,
): number {
  const p = Math.max(0, Math.min(1, progress));
  const dataset = getDataset(run.datasetId);
  const startLoss =
    dataset.quality >= 80 ? 2.5 : dataset.quality >= 60 ? 2.9 : 3.4;
  const runHash = hashString(`${run.id}:${run.startedDay}`);
  const phase = ((runHash % 1000) / 1000) * Math.PI * 2;
  const decay = startLoss * Math.exp(-4.2 * p);
  const wobble =
    0.07 * Math.sin(p * 38 + phase) * (1 - p) +
    0.05 * Math.sin(p * 91 + phase * 1.7) * (1 - p);
  const tick = Math.floor(p * 97) + (runHash % 1009);
  const noise = (randomAt(seed, tick) - 0.5) * 0.05 * (1 - p);
  return Math.max(0.05, 0.3 + decay + wobble + noise);
}

export interface LossPoint {
  progress: number;
  loss: number;
}

/** Loss samples from 0 to the run's current progress. */
export function buildLossSeries(
  run: Pick<TrainingRun, "id" | "startedDay" | "datasetId" | "workDone" | "workTotal">,
  seed: number,
  samples = 48,
): LossPoint[] {
  const progress =
    run.workTotal > EPSILON
      ? Math.max(0, Math.min(1, run.workDone / run.workTotal))
      : 0;
  const count = Math.max(1, Math.ceil(progress * samples));
  const points: LossPoint[] = [];
  for (let i = 0; i <= count; i += 1) {
    const p = progress === 0 ? 0 : (i / count) * progress;
    points.push({ progress: p, loss: lossAtProgress(run, seed, p) });
  }
  return points;
}

/**
 * Split the overall score into three category scores whose average equals the
 * overall score. Draws from the seeded RNG.
 */
export function makeCategoryScores(
  score: number,
  state: GameState,
): Record<CategoryId, number> {
  const delta = nextInt(state, -4, 4);
  const slot = nextInt(state, 0, 2);
  let chat = 0;
  let code = 0;
  let reasoning = 0;
  if (slot === 0) {
    chat = delta;
    code = -delta;
  } else if (slot === 1) {
    code = delta;
    reasoning = -delta;
  } else {
    reasoning = delta;
    chat = -delta;
  }
  return {
    chat: round1(Math.max(0, score + chat)),
    code: round1(Math.max(0, score + code)),
    reasoning: round1(Math.max(0, score + reasoning)),
  };
}

/** Overall score for a completed run. Draws the -3..3 swing from the RNG. */
export function computeFinalScore(
  run: Pick<TrainingRun, "modelId" | "datasetId" | "scoreModifier">,
  swing: number,
): number {
  const base = getScoreBasePart(run.modelId, run.datasetId);
  const raw = base + run.scoreModifier + swing;
  return round1(Math.max(0.5, raw));
}
