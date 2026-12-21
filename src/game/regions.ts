import { BALANCE } from "../data/balance";
import { getCity, type City } from "../data/cities";
import { CONTINENT_IDS, type ContinentId } from "../data/continents";
import { REGION_ECONOMY, REGION_HUBS } from "../data/regions";
import { getMetrics, type Metrics } from "./derived";
import {
  getDataCenterCost,
  getRackEffectiveCompute,
  getRackPowerMax,
  getRackRawCompute,
  getRackTemperatureC,
  getRackTotalKW,
} from "./infrastructure";
import { EPSILON } from "./rng";
import { getLiveModel } from "./serving";
import { getRegionAmbientBonus, isDcOffline } from "./world";
import type {
  DataCenterState,
  DcMode,
  GameState,
  RackState,
  RegionState,
} from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getHomeRegionId(state: GameState): ContinentId {
  return getCity(state.company.cityId).continent;
}

/** Initialize one region record per continent. The home region uses HQ. */
export function createRegions(homeCityId: string): RegionState[] {
  const home = getCity(homeCityId);
  return CONTINENT_IDS.map((id) => ({
    id,
    cityId: id === home.continent ? home.id : REGION_HUBS[id],
    dataCenter: null,
  }));
}

/** Build the standard regional rack: 4× T2, 4 kW, CRAC, breaker on. */
export function createDataCenterRack(state: GameState): RackState {
  const { gpuTier, gpuCount, powerCapacityKW, cooling } = REGION_ECONOMY.dcRack;
  const gpus = Array.from({ length: gpuCount }, (_, slot) => ({
    id: `gpu-dc-${state.nextId + slot}`,
    tier: gpuTier,
    enabled: true,
    slot,
  }));
  return {
    gpus,
    inventory: [],
    powerCapacityKW,
    cooling,
    breakerOn: true,
    breakerTripped: false,
    rackShutdown: false,
    mode: "auto",
  };
}

export function getRegion(state: GameState, regionId: string): RegionState | undefined {
  return state.regions.find((region) => region.id === regionId);
}

export function isHomeRegion(state: GameState, regionId: ContinentId): boolean {
  return getHomeRegionId(state) === regionId;
}

export function hasDataCenter(state: GameState, regionId: ContinentId): boolean {
  if (isHomeRegion(state, regionId)) return true;
  return Boolean(getRegion(state, regionId)?.dataCenter);
}

export function hasRivalDataCenter(state: GameState, regionId: ContinentId): boolean {
  return state.rivalDcs.some((dc) => dc.regionId === regionId);
}

/**
 * User shares by region: home keeps 60%; every other region shares 40%
 * weighted by its hub market.
 */
export function getRegionShares(state: GameState): Record<ContinentId, number> {
  const shares = {} as Record<ContinentId, number>;
  const home = getHomeRegionId(state);
  const regions = state.regions.length > 0 ? state.regions : createRegions(state.company.cityId);
  const others = regions.filter((region) => region.id !== home);
  const marketTotal = others.reduce(
    (sum, region) => sum + getCity(region.cityId).market,
    0,
  );
  for (const region of regions) {
    if (region.id === home) {
      shares[region.id] = REGION_ECONOMY.homeShare;
    } else {
      const market = getCity(region.cityId).market;
      shares[region.id] =
        marketTotal > EPSILON
          ? (REGION_ECONOMY.awayShare * market) / marketTotal
          : REGION_ECONOMY.awayShare / Math.max(1, others.length);
    }
  }
  return shares;
}

/** Market multiplier for a region, reduced while a rival DC is unanswered. */
export function getRegionMarket(state: GameState, regionId: ContinentId): number {
  const region = getRegion(state, regionId);
  const city = getCity(region?.cityId ?? state.company.cityId);
  const rivalPenalty =
    !isHomeRegion(state, regionId) &&
    hasRivalDataCenter(state, regionId) &&
    !hasDataCenter(state, regionId)
      ? 1 - REGION_ECONOMY.rivalDcGrowthPenalty
      : 1;
  return city.market * rivalPenalty;
}

export interface RegionStatus {
  region: RegionState;
  city: City;
  isHome: boolean;
  hasDataCenter: boolean;
  hasRivalDataCenter: boolean;
  share: number;
  users: number;
  demand: number;
  capacity: number;
  latencyMs: number;
  latencyMultiplier: number;
  red: boolean;
}

function regionCapacity(
  state: GameState,
  region: RegionState,
  metrics: Metrics,
): number {
  if (isHomeRegion(state, region.id)) {
    return metrics.homeInferenceCompute;
  }
  const dc = region.dataCenter;
  if (!dc) return 0;
  if (isDcOffline(state, region.id)) return 0;
  const compute = getRackEffectiveCompute(
    state,
    dc.rack,
    getCity(region.cityId),
    getRegionAmbientBonus(state, region.id),
  );
  if (dc.rack.mode === "training") return 0;
  if (dc.rack.mode === "inference") return compute;
  return compute * metrics.inferenceShare;
}

function isRegionRed(
  state: GameState,
  region: RegionState,
  share: number,
  metrics: Metrics,
): boolean {
  const users = state.users * share;
  if (users + EPSILON < REGION_ECONOMY.redMinUsers) return false;
  const hasDc = isHomeRegion(state, region.id) || region.dataCenter !== null;
  if (!hasDc) return true;
  const demand = metrics.demand * share;
  const capacity = regionCapacity(state, region, metrics);
  return demand > capacity + EPSILON;
}

/**
 * Global Free-growth factor from data centers and rival DCs. Baseline is 1.0:
 * a local, non-red DC adds a market-weighted growth bonus; an unanswered rival
 * DC subtracts part of that region's share.
 */
export function getRegionGrowthFactor(
  state: GameState,
  metrics: Metrics = getMetrics(state),
): number {
  if (state.users <= EPSILON) return 1;
  const shares = getRegionShares(state);
  const home = getHomeRegionId(state);
  let factor = 1;
  for (const region of state.regions) {
    if (region.id === home) continue;
    const share = shares[region.id] ?? 0;
    const hasDc = region.dataCenter !== null;
    const rivalDc = hasRivalDataCenter(state, region.id);
    if (hasDc && !isRegionRed(state, region, share, metrics)) {
      factor += share * getCity(region.cityId).market * REGION_ECONOMY.dcGrowthBonus;
    } else if (rivalDc) {
      factor -= share * REGION_ECONOMY.rivalDcGrowthPenalty;
    }
  }
  return clamp(factor, 0.2, 2);
}

export function getRegionStatuses(state: GameState): RegionStatus[] {
  const metrics = getMetrics(state);
  const shares = getRegionShares(state);
  const live = getLiveModel(state);
  const cloudLatency =
    metrics.cloudServingInference ? 1 + REGION_ECONOMY.cloudLatencyPenalty : 1;

  return state.regions.map((region) => {
    const city = getCity(region.cityId);
    const home = isHomeRegion(state, region.id);
    const hasDc = home || region.dataCenter !== null;
    const rivalDc = hasRivalDataCenter(state, region.id);
    const share = shares[region.id] ?? 0;
    const users = state.users * share;
    const demand = metrics.demand * share;
    const capacity = regionCapacity(state, region, metrics);
    const red = isRegionRed(state, region, share, metrics);
    const util = capacity > EPSILON ? demand / capacity : demand > EPSILON ? Infinity : 0;

    let latencyMs = 0;
    let latencyMultiplier = cloudLatency;
    if (live) {
      if (red) {
        latencyMultiplier = REGION_ECONOMY.noDcLatencyMultiplier * cloudLatency;
        latencyMs = Math.round(
          (BALANCE.latency.overloadBaseMs +
            Math.min(
              BALANCE.latency.overloadMaxExtraMs,
              Math.max(1, state.overloadStreak) * BALANCE.latency.overloadPerDayMs,
            )) *
            cloudLatency,
        );
        if (!hasDc) {
          latencyMs = Math.max(latencyMs, Math.round(BALANCE.latency.baseMs * latencyMultiplier));
        }
      } else if (hasDc) {
        latencyMultiplier = cloudLatency;
        latencyMs = Math.round(
          (BALANCE.latency.baseMs +
            Math.min(1, Number.isFinite(util) ? util : 1) * BALANCE.latency.utilMs) *
            latencyMultiplier,
        );
      } else {
        latencyMultiplier = REGION_ECONOMY.noDcLatencyMultiplier * cloudLatency;
        latencyMs = Math.round(BALANCE.latency.baseMs * latencyMultiplier);
      }
    }

    return {
      region,
      city,
      isHome: home,
      hasDataCenter: hasDc,
      hasRivalDataCenter: rivalDc,
      share,
      users,
      demand,
      capacity,
      latencyMs,
      latencyMultiplier,
      red,
    };
  });
}

export function getDataCenterPurchaseCost(): number {
  return getDataCenterCost();
}

/** Create a purchased DC record without charging cash (actions do that). */
export function buildDataCenter(
  state: GameState,
  regionId: ContinentId,
): DataCenterState | null {
  const region = getRegion(state, regionId);
  if (!region || isHomeRegion(state, regionId)) return null;
  return {
    id: `dc-${state.nextId}`,
    regionId,
    cityId: region.cityId,
    rack: createDataCenterRack(state),
    purchasedDay: state.day,
  };
}

/** Local rack summary for a data center's UI. */
export function getDataCenterRackInfo(state: GameState, dc: DataCenterState) {
  const city = getCity(dc.cityId);
  const ambient = getRegionAmbientBonus(state, dc.regionId);
  const powerCapacityKW = dc.rack.powerCapacityKW;
  const totalKW = getRackTotalKW(state, dc.rack);
  return {
    city,
    compute: isDcOffline(state, dc.regionId)
      ? 0
      : getRackEffectiveCompute(state, dc.rack, city, ambient),
    rawCompute: getRackRawCompute(dc.rack),
    kw: totalKW,
    powerCapacityKW,
    powerMaxKW: getRackPowerMax(state, dc.regionId),
    temperatureC: getRackTemperatureC(state, dc.rack, city, ambient),
    cooling: dc.rack.cooling,
    breakerOk: dc.rack.breakerOn && !dc.rack.breakerTripped,
    breakerTripped: dc.rack.breakerTripped,
    shutdown: dc.rack.rackShutdown,
    offline: isDcOffline(state, dc.regionId),
    slots: dc.rack.gpus.length,
    totalSlots: REGION_ECONOMY.dcRack.slots,
    mode: dc.rack.mode as DcMode,
  };
}
