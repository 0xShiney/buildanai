import { BALANCE } from "../data/balance";
import { getCity, type City } from "../data/cities";
import { getGpuTier } from "../data/gpus";
import { CLOUD_RENTAL } from "../data/m3";
import { PPA } from "../data/m4";
import { getModelTier } from "../data/models";
import { getCloudCap, getCloudDailyCost, getEffectiveCloudCompute } from "./cloud";
import { getPlanEconomy } from "./economy";
import {
  getTotalDataCenterCompute,
  getTotalFixedDailyCost,
} from "./infrastructure";
import { getCoolingKCooling } from "./infrastructure";
import { EPSILON } from "./rng";
import {
  getComputeDrain,
  getFreeServingModel,
  getLiveModel,
} from "./serving";
import {
  getInfraCoolingC,
  getMlSpeedBonus,
  getPayroll,
  getStaffHeatC,
} from "./staff";
import { getRegionAmbientBonus, isHqOffline } from "./world";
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
  /** Fixed rack cost (HQ + purchased data centers). */
  dailyCost: number;
  /** Variable serving compute cost. */
  dailyComputeCost: number;
  /** Payroll for all staff. */
  payrollCost: number;
  /** Rented cloud compute cost. */
  cloudCost: number;
  /** All daily costs: fixed + variable compute + payroll + cloud. */
  totalCostPerDay: number;
  dailyRevenue: number;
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
  /** Compute reserved for private Enterprise deployments. */
  reservedCompute: number;
  inferenceCompute: number;
  /** Home-region inference capacity (HQ rack only). */
  homeInferenceCompute: number;
  /** HQ rack compute after heat/breaker. */
  hqRawCompute: number;
  hqEffectiveCompute: number;
  /** Purchased data center compute. */
  dataCenterCompute: number;
  /** Rented cloud compute in the pool. */
  cloudCompute: number;
  cloudCap: number;
  /** True when rented cloud is serving part of inference. */
  cloudServingInference: boolean;
  demand: number;
  utilization: number;
  overloaded: boolean;
  latencyMs: number;
  trainingSpeed: number;
  totalGpus: number;
}

export function getCoolingK(cooling: CoolingId): number {
  return getCoolingKCooling(cooling);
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

/** HQ ambient temperature including active heat waves in the home region. */
export function getTemperatureC(state: GameState): number {
  const city = getCity(state.company.cityId);
  return (
    city.ambientC +
    getRegionAmbientBonus(state, city.continent) +
    getTotalKW(state) * getCoolingK(state.rack.cooling) -
    getInfraCoolingC(state) +
    getStaffHeatC(state)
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
  const factor = state.ppaStatus === "active" ? PPA.tariffFactor : 1;
  const rent = city.rent;
  const electricity = getTotalKW(state) * 24 * city.tariff * factor;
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
  const hqRawCompute = getRawCompute(state);
  const powerCapacityKW = rack.powerCapacityKW;
  const coolingK = getCoolingK(rack.cooling);
  const temperatureC =
    city.ambientC +
    getRegionAmbientBonus(state, city.continent) +
    totalKW * coolingK -
    getInfraCoolingC(state) +
    getStaffHeatC(state);

  const deadByTemp = temperatureC >= BALANCE.heat.shutdownAtC - EPSILON;
  const shutdown = rack.rackShutdown || deadByTemp;
  const breakerOk = rack.breakerOn && !rack.breakerTripped;
  const overheated = temperatureC > BALANCE.heat.throttleAboveC + EPSILON;

  let computeFactor = 0;
  if (breakerOk && !shutdown) {
    computeFactor = overheated ? BALANCE.heat.throttleFactor : 1;
  }
  const throttled = breakerOk && !shutdown && overheated;
  const hqOffline = isHqOffline(state);
  const hqEffectiveCompute = hqOffline ? 0 : hqRawCompute * computeFactor;
  const dataCenterCompute = getTotalDataCenterCompute(state);
  const cloudCompute = getEffectiveCloudCompute(state);
  const effectiveCompute = hqEffectiveCompute + dataCenterCompute + cloudCompute;

  const liveModel = getLiveModel(state);
  const economy = getPlanEconomy(state);
  const reservedCompute = liveModel ? economy.enterprise.demand : 0;
  const availableCompute = Math.max(0, effectiveCompute - reservedCompute);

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
  const inferenceCompute = Math.max(
    0,
    availableCompute * inferenceShare - drain,
  );
  const homeAvailable = Math.max(0, hqEffectiveCompute - reservedCompute);
  const homeInferenceCompute = Math.max(
    0,
    homeAvailable * inferenceShare - drain,
  );
  const sharedDemand = economy.sharedDemand;
  const demand = economy.totalDemand;
  const overloaded =
    sharedDemand > inferenceCompute + EPSILON ||
    reservedCompute > effectiveCompute + EPSILON;
  const cloudServingInference =
    cloudCompute > EPSILON && Boolean(liveModel) && inferenceShare > EPSILON;

  let utilization = 0;
  if (demand > EPSILON) {
    const capacity = inferenceCompute + reservedCompute;
    utilization =
      capacity <= EPSILON ? Number.POSITIVE_INFINITY : demand / capacity;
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
    if (cloudServingInference) {
      latencyMs = Math.round(latencyMs * (1 + CLOUD_RENTAL.inferenceLatencyPenalty));
    }
  }

  const tariffFactor = state.ppaStatus === "active" ? PPA.tariffFactor : 1;
  const dailyRent = city.rent;
  const dailyElectricityCost = totalKW * 24 * city.tariff * tariffFactor;
  const dailyCost = getTotalFixedDailyCost(state);
  const payrollCost = getPayroll(state);
  const cloudCost = getCloudDailyCost(state);
  const dailyRevenue = economy.totalRevenue;
  const dailyComputeCost = Math.max(
    0,
    economy.totalComputeCost - dailyCost,
  );
  const totalCostPerDay =
    dailyCost + dailyComputeCost + payrollCost + cloudCost;
  const netPerDay = dailyRevenue - totalCostPerDay;
  const runwayDays = getRunwayDaysFrom(state.cash, netPerDay);

  return {
    city,
    installed,
    enabledGpus,
    totalKW,
    powerCapacityKW,
    powerHeadroomKW: powerCapacityKW - totalKW,
    rawCompute: hqRawCompute + dataCenterCompute,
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
    dailyComputeCost,
    payrollCost,
    cloudCost,
    totalCostPerDay,
    dailyRevenue,
    netPerDay,
    runwayDays,
    liveModel,
    freeServingModel: getFreeServingModel(state),
    isTraining,
    trainingShare,
    inferenceShare,
    drain,
    reservedCompute,
    inferenceCompute,
    homeInferenceCompute,
    hqRawCompute,
    hqEffectiveCompute,
    dataCenterCompute,
    cloudCompute,
    cloudCap: getCloudCap(state),
    cloudServingInference,
    demand,
    utilization,
    overloaded,
    latencyMs,
    trainingSpeed: isTraining
      ? effectiveCompute * trainingShare * (1 + getMlSpeedBonus(state))
      : 0,
    totalGpus: installed.length + rack.inventory.length,
  };
}

/** Training speed if a run started right now, at the current rack and split. */
export function getProjectedTrainingSpeed(state: GameState): number {
  const metrics = getMetrics(state);
  const share = metrics.liveModel
    ? Math.min(1, Math.max(0, state.trainingShare / 100))
    : 1;
  return metrics.effectiveCompute * share * (1 + getMlSpeedBonus(state));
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
