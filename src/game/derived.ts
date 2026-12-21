import { BALANCE } from "../data/balance";
import { getCity, type City } from "../data/cities";
import { CLOUD_RENTAL } from "../data/m3";
import { PPA } from "../data/m4";
import { getModelTier } from "../data/models";
import { getCloudCap, getCloudDailyCost, getEffectiveCloudCompute } from "./cloud";
import { getPlanEconomy } from "./economy";
import {
  getCoolingKCooling,
  getPurchasedDataCenters,
  getRackEffectiveCompute,
  getRackRawCompute,
  getRackRawTotalKW,
  getRackTemperatureC,
  getRackTotalKW,
  getTotalFixedDailyCost,
} from "./infrastructure";
import {
  getCoolingKFor,
  getParamsMultiplier,
  getTechScoreBonus,
  getTrainingSpeedResearchMult,
  isModelTierUnlocked,
} from "./research";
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
import type {
  CoolingId,
  DcMode,
  GameState,
  GpuInstance,
  ModelRecord,
} from "./types";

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
  /** Effective compute of racks set to Auto plus rented cloud. */
  autoCompute: number;
  /** Effective compute of racks pinned to Training. */
  trainingModeCompute: number;
  /** Effective compute of racks pinned to Inference. */
  inferenceModeCompute: number;
  /** Compute actually going to training today (zero without an active run). */
  trainingCompute: number;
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
  /** Global allocation slider share (drives Auto-mode DCs). */
  trainingShare: number;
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

export function getCoolingK(cooling: CoolingId, state?: GameState): number {
  return state ? getCoolingKFor(state, cooling) : getCoolingKCooling(cooling);
}

export function getTotalKW(state: GameState): number {
  return getRackTotalKW(state, state.rack);
}

export function getRawCompute(state: GameState): number {
  return getRackRawCompute(state.rack);
}

/** HQ ambient temperature including active heat waves in the home region. */
export function getTemperatureC(state: GameState): number {
  const city = getCity(state.company.cityId);
  return (
    getRackTemperatureC(
      state,
      state.rack,
      city,
      getRegionAmbientBonus(state, city.continent),
    ) -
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
  const electricity = getRackRawTotalKW(state.rack) * 24 * city.tariff * factor;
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

function modeOf(state: GameState, dcId: string): DcMode {
  if (dcId === "hq") return state.rack.mode;
  return (
    state.regions.find((region) => region.id === dcId)?.dataCenter?.rack.mode ??
    "auto"
  );
}

export function getMetrics(state: GameState): Metrics {
  const city = getCity(state.company.cityId);
  const rack = state.rack;
  const installed = rack.gpus;
  const enabledGpus = installed.filter((gpu) => gpu.enabled);
  const totalKW = getRackTotalKW(state, rack);
  const hqRawCompute = getRackRawCompute(rack);
  const powerCapacityKW = rack.powerCapacityKW;
  const coolingK = getCoolingKFor(state, rack.cooling);
  const temperatureC =
    getRackTemperatureC(
      state,
      rack,
      city,
      getRegionAmbientBonus(state, city.continent),
    ) -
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
  const hqEffectiveCompute = hqOffline
    ? 0
    : getRackEffectiveCompute(
        state,
        rack,
        city,
        getRegionAmbientBonus(state, city.continent),
      );

  const cloudCompute = getEffectiveCloudCompute(state);

  // Per-DC pools by mode. Rented cloud has no DC, so it follows Auto.
  let autoCompute = cloudCompute + (rack.mode === "auto" ? hqEffectiveCompute : 0);
  let trainingModeCompute = rack.mode === "training" ? hqEffectiveCompute : 0;
  let inferenceModeCompute = rack.mode === "inference" ? hqEffectiveCompute : 0;
  let dataCenterCompute = 0;
  for (const dc of getPurchasedDataCenters(state)) {
    if (dc.rack.mode !== "auto") {
      const dcCompute = getDcCompute(state, dc.regionId);
      dataCenterCompute += dcCompute;
      const mode = modeOf(state, dc.regionId);
      if (mode === "training") trainingModeCompute += dcCompute;
      else if (mode === "inference") inferenceModeCompute += dcCompute;
      continue;
    }
    const dcCompute = getDcCompute(state, dc.regionId);
    dataCenterCompute += dcCompute;
    autoCompute += dcCompute;
  }

  const effectiveCompute =
    autoCompute + trainingModeCompute + inferenceModeCompute;

  const liveModel = getLiveModel(state);
  const economy = getPlanEconomy(state);
  const reservedCompute = liveModel ? economy.enterprise.demand : 0;
  const isTraining = state.activeRun !== null;

  // Scale every pool by the share left after Enterprise reservations. This
  // keeps the all-Auto case identical to the old single-pool math.
  const scale =
    effectiveCompute > EPSILON
      ? Math.max(0, effectiveCompute - reservedCompute) / effectiveCompute
      : 0;
  const autoAvail = autoCompute * scale;
  const trainAvail = trainingModeCompute * scale;
  const inferAvail = inferenceModeCompute * scale;

  let trainingShare = 0;
  let inferenceShare = 0;
  let trainingPool = 0;
  let inferencePool = 0;
  const drain = liveModel ? getComputeDrain(state) : 0;

  if (!liveModel) {
    trainingShare = isTraining ? 1 : 0;
    inferenceShare = 0;
    trainingPool = isTraining ? trainAvail + autoAvail : 0;
    inferencePool = 0;
  } else if (isTraining) {
    const pct = Math.min(100, Math.max(0, state.trainingShare));
    trainingShare = pct / 100;
    inferenceShare = 1 - trainingShare;
    trainingPool = trainAvail + autoAvail * trainingShare;
    inferencePool = Math.max(0, inferAvail + autoAvail * inferenceShare - drain);
  } else {
    trainingShare = 0;
    inferenceShare = 1;
    trainingPool = 0;
    inferencePool = Math.max(0, inferAvail + autoAvail - drain);
  }

  const inferenceCompute = Math.max(0, inferencePool);
  const trainingCompute = Math.max(0, trainingPool);

  // Home-region inference capacity: HQ rack only, minus its reserve share.
  const homeReserve = Math.min(reservedCompute, hqEffectiveCompute);
  let homeInferenceCompute = 0;
  if (liveModel) {
    const hqShare = rack.mode === "training" ? 0 : rack.mode === "inference" ? 1 : inferenceShare;
    homeInferenceCompute = Math.max(
      0,
      Math.max(0, hqEffectiveCompute - homeReserve) * hqShare - drain,
    );
  }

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
    autoCompute,
    trainingModeCompute,
    inferenceModeCompute,
    trainingCompute,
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
    trainingSpeed:
      isTraining && trainingCompute > EPSILON
        ? trainingCompute *
          (1 + getMlSpeedBonus(state)) *
          getTrainingSpeedResearchMult(state)
        : 0,
    totalGpus: installed.length + rack.inventory.length,
  };
}

/** Effective compute of a purchased DC, using the DC's own city and region. */
export function getDcCompute(state: GameState, regionId: string): number {
  const region = state.regions.find((item) => item.id === regionId);
  const dc = region?.dataCenter;
  if (!region || !dc) return 0;
  if (state.world.outages.some((o) => o.dcId === regionId && o.daysLeft > 0)) {
    return 0;
  }
  return getRackEffectiveCompute(
    state,
    dc.rack,
    getCity(dc.cityId),
    getRegionAmbientBonus(state, regionId),
  );
}

/** Training speed if a run started right now, with the current DC modes. */
export function getProjectedTrainingSpeed(state: GameState): number {
  const metrics = getMetrics(state);
  const live = metrics.liveModel;
  const s = live ? Math.min(1, Math.max(0, state.trainingShare / 100)) : 1;
  const scale =
    metrics.effectiveCompute > EPSILON
      ? Math.max(0, metrics.effectiveCompute - metrics.reservedCompute) /
        metrics.effectiveCompute
      : 0;
  const pool = live
    ? metrics.trainingModeCompute * scale + metrics.autoCompute * scale * s
    : metrics.trainingModeCompute * scale + metrics.autoCompute * scale;
  return pool * (1 + getMlSpeedBonus(state)) * getTrainingSpeedResearchMult(state);
}

export function isDatasetOwned(state: GameState, datasetId: string): boolean {
  return state.ownedDatasets.some((id) => id === datasetId);
}

export function isModelReleased(state: GameState, tierId: string): boolean {
  return state.models.some(
    (model) => model.tierId === tierId && model.status !== "trained",
  );
}

/** Model tiers are gated by the current parameter research node. */
export function isModelUnlocked(state: GameState, tierId: string): boolean {
  const tier = getModelTier(tierId as Parameters<typeof getModelTier>[0]);
  if (tier.id !== tierId) return false;
  return isModelTierUnlocked(state, tier.id);
}

export { getParamsMultiplier, getTechScoreBonus };
