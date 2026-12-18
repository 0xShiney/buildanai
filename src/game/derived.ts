import { BALANCE } from "../data/balance";
import { getCity, type City } from "../data/cities";
import { getGpuTier } from "../data/gpus";
import { getModelTier } from "../data/models";
import { getPlanEconomy } from "./economy";
import { EPSILON } from "./rng";
import {
  getComputeDrain,
  getFreeServingModel,
  getLiveModel,
} from "./serving";
import type { CoolingId, GameState, GpuInstance, ModelRecord } from "./types";

export interface Metrics {
  city: City;
  installed: GpuInstance[];
  enabledGpus: GpuInstance[];
  totalKW: number;
  powerCapacityKW: number;
  powerHeadroomKW: number;
  rawCompute: number;
  computeFactor: number;
  effectiveCompute: number;
  coolingK: number;
  temperatureC: number;
  overheated: boolean;
  shutdown: boolean;
  breakerOk: boolean;
  canResetBreaker: boolean;
  throttled: boolean;
  dailyRent: number;
  dailyElectricityCost: number;
  dailyCost: number;
  dailyRevenue: number;
  dailyComputeCost: number;
  netPerDay: number;
  runwayDays: number;
  liveModel: ModelRecord | undefined;
  freeServingModel: ModelRecord | undefined;
  isTraining: boolean;
  /** Fraction of effective compute given to training (0–1). */
  trainingShare: number;
  /** Fraction of effective compute given to inference (0–1). */
  inferenceShare: number;
  /** Compute units lost to idle released models. */
  drain: number;
  inferenceCompute: number;
  demand: number;
  utilization: number;
  overloaded: boolean;
  latencyMs: number;
  trainingSpeed: number;
  totalGpus: number;
}

export function getCoolingK(cooling: CoolingId): number {
  return cooling === "crac" ? BALANCE.cooling.cracK : BALANCE.cooling.fanK;
}

export function getTotalKW(state: GameState): number {
  return state.rack.gpus.reduce(
    (sum, gpu) => (gpu.enabled ? sum + getGpuTier(gpu.tier).kw : sum),
    0,
  );
}

export function getRawCompute(state: GameState): number {
  return state.rack.gpus.reduce(
    (sum, gpu) => (gpu.enabled ? sum + getGpuTier(gpu.tier).compute : sum),
    0,
  );
}

export function getTemperatureC(state: GameState): number {
  return (
    getCity(state.company.cityId).ambientC +
    getTotalKW(state) * getCoolingK(state.rack.cooling)
  );
}

/** userCap = score² × 10 × cityMarket */
export function getUserCap(score: number, market: number): number {
  const safe = Math.max(0, score);
  return safe * safe * 10 * market;
}

/** A trained model that the player has not seen the benchmark reveal for yet. */
export function getUnrevealedModel(state: GameState): ModelRecord | undefined {
  return state.models.find(
    (model) => model.status === "trained" && !model.revealed,
  );
}

export function getDailyCosts(state: GameState): {
  rent: number;
  electricity: number;
  total: number;
} {
  const city = getCity(state.company.cityId);
  const rent = city.rent;
  const electricity = getTotalKW(state) * 24 * city.tariff;
  return { rent, electricity, total: rent + electricity };
}

export function getRunwayDaysFrom(cash: number, netPerDay: number): number {
  if (netPerDay >= 0) return Number.POSITIVE_INFINITY;
  return cash / -netPerDay;
}

/** Daily inference demand across every plan, in compute units. */
export function getDemand(state: GameState): number {
  return getPlanEconomy(state).totalDemand;
}

export function getMetrics(state: GameState): Metrics {
  const city = getCity(state.company.cityId);
  const rack = state.rack;
  const installed = rack.gpus;
  const enabledGpus = installed.filter((gpu) => gpu.enabled);
  const totalKW = getTotalKW(state);
  const rawCompute = getRawCompute(state);
  const powerCapacityKW = rack.powerCapacityKW;
  const coolingK = getCoolingK(rack.cooling);
  const temperatureC = city.ambientC + totalKW * coolingK;

  const deadByTemp = temperatureC >= BALANCE.heat.shutdownAtC - EPSILON;
  const shutdown = rack.rackShutdown || deadByTemp;
  const breakerOk = rack.breakerOn && !rack.breakerTripped;
  const overheated = temperatureC > BALANCE.heat.throttleAboveC + EPSILON;

  let computeFactor = 0;
  if (breakerOk && !shutdown) {
    computeFactor = overheated ? BALANCE.heat.throttleFactor : 1;
  }
  const throttled = breakerOk && !shutdown && overheated;
  const effectiveCompute = rawCompute * computeFactor;

  const liveModel = getLiveModel(state);
  const isTraining = state.activeRun !== null;
  let trainingShare = 0;
  let inferenceShare = 0;
  if (!liveModel) {
    trainingShare = isTraining ? 1 : 0;
    inferenceShare = 0;
  } else if (isTraining) {
    const pct = Math.min(100, Math.max(0, state.trainingShare));
    trainingShare = pct / 100;
    inferenceShare = 1 - trainingShare;
  } else {
    trainingShare = 0;
    inferenceShare = 1;
  }

  const drain = liveModel ? getComputeDrain(state) : 0;
  const economy = getPlanEconomy(state);
  const inferenceCompute = Math.max(
    0,
    effectiveCompute * inferenceShare - drain,
  );
  const demand = economy.totalDemand;
  const overloaded = demand > inferenceCompute + EPSILON;

  let utilization = 0;
  if (demand > EPSILON) {
    utilization =
      inferenceCompute <= EPSILON
        ? Number.POSITIVE_INFINITY
        : demand / inferenceCompute;
  }

  let latencyMs = 0;
  if (liveModel) {
    if (overloaded) {
      latencyMs = Math.round(
        BALANCE.latency.overloadBaseMs +
          Math.min(
            BALANCE.latency.overloadMaxExtraMs,
            Math.max(1, state.overloadStreak) * BALANCE.latency.overloadPerDayMs,
          ),
      );
    } else {
      latencyMs = Math.round(
        BALANCE.latency.baseMs +
          Math.min(1, utilization) * BALANCE.latency.utilMs,
      );
    }
  }

  const dailyRent = city.rent;
  const dailyElectricityCost = totalKW * 24 * city.tariff;
  const dailyCost = dailyRent + dailyElectricityCost;
  const dailyRevenue = economy.totalRevenue;
  const dailyComputeCost = Math.max(
    0,
    economy.totalComputeCost - dailyCost,
  );
  const netPerDay = dailyRevenue - economy.totalComputeCost;
  const runwayDays = getRunwayDaysFrom(state.cash, netPerDay);

  return {
    city,
    installed,
    enabledGpus,
    totalKW,
    powerCapacityKW,
    powerHeadroomKW: powerCapacityKW - totalKW,
    rawCompute,
    computeFactor,
    effectiveCompute,
    coolingK,
    temperatureC,
    overheated,
    shutdown,
    breakerOk,
    canResetBreaker:
      !breakerOk && totalKW <= powerCapacityKW + EPSILON && !shutdown,
    throttled,
    dailyRent,
    dailyElectricityCost,
    dailyCost,
    dailyRevenue,
    dailyComputeCost,
    netPerDay,
    runwayDays,
    liveModel,
    freeServingModel: getFreeServingModel(state),
    isTraining,
    trainingShare,
    inferenceShare,
    drain,
    inferenceCompute,
    demand,
    utilization,
    overloaded,
    latencyMs,
    trainingSpeed: isTraining ? effectiveCompute * trainingShare : 0,
    totalGpus: installed.length + rack.inventory.length,
  };
}

/** Training speed if a run started right now, at the current rack and split. */
export function getProjectedTrainingSpeed(state: GameState): number {
  const metrics = getMetrics(state);
  const share = metrics.liveModel
    ? Math.min(1, Math.max(0, state.trainingShare / 100))
    : 1;
  return metrics.effectiveCompute * share;
}

export function isDatasetOwned(state: GameState, datasetId: string): boolean {
  return state.ownedDatasets.some((id) => id === datasetId);
}

export function isModelReleased(state: GameState, tierId: string): boolean {
  return state.models.some(
    (model) => model.tierId === tierId && model.status !== "trained",
  );
}

export function isModelUnlocked(state: GameState, tierId: string): boolean {
  const tier = getModelTier(tierId as Parameters<typeof getModelTier>[0]);
  if (tier.id !== tierId || tier.unlockAfter === null) return true;
  return isModelReleased(state, tier.unlockAfter);
}
