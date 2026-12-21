import { BALANCE } from "../data/balance";
import { getCity, type City } from "../data/cities";
import type { ContinentId } from "../data/continents";
import { getGpuTier } from "../data/gpus";
import { PPA } from "../data/m4";
import { REGION_ECONOMY } from "../data/regions";
import { getDataCenterCost } from "../data/regions";
import {
  getCoolingKFor,
  getNetworkEfficiency,
  getPowerKwFactor,
  getPueFactor,
} from "./research";
import { EPSILON } from "./rng";
import { getRegionAmbientBonus, isDcOffline } from "./world";
import type {
  CoolingId,
  DataCenterState,
  GameState,
  RackState,
} from "./types";

export function getCoolingKCooling(cooling: RackState["cooling"]): number {
  return cooling === "crac" ? BALANCE.cooling.cracK : BALANCE.cooling.fanK;
}

/** Raw kW of a rack, before Power Capping. */
export function getRackRawTotalKW(rack: RackState): number {
  return rack.gpus.reduce(
    (sum, gpu) => (gpu.enabled ? sum + getGpuTier(gpu.tier).kw : sum),
    0,
  );
}

/** kW draw with Power Capping research applied. */
export function getRackTotalKW(state: GameState, rack: RackState): number {
  return getRackRawTotalKW(rack) * getPowerKwFactor(state);
}

export function getRackRawCompute(rack: RackState): number {
  return rack.gpus.reduce(
    (sum, gpu) => (gpu.enabled ? sum + getGpuTier(gpu.tier).compute : sum),
    0,
  );
}

export function getRackTemperatureC(
  state: GameState,
  rack: RackState,
  city: City,
  ambientBonusC = 0,
): number {
  return (
    city.ambientC +
    ambientBonusC +
    getRackTotalKW(state, rack) * getCoolingKFor(state, rack.cooling)
  );
}

/** Rack compute after breaker, shutdown, heat throttling, and network. */
export function getRackEffectiveCompute(
  state: GameState,
  rack: RackState,
  city: City,
  ambientBonusC = 0,
): number {
  const raw = getRackRawCompute(rack) * getNetworkEfficiency(state, rack);
  const breakerOk = rack.breakerOn && !rack.breakerTripped;
  const temp = getRackTemperatureC(state, rack, city, ambientBonusC);
  const shutdown = rack.rackShutdown || temp >= BALANCE.heat.shutdownAtC - EPSILON;
  if (!breakerOk || shutdown) return 0;
  return temp > BALANCE.heat.throttleAboveC + EPSILON
    ? raw * BALANCE.heat.throttleFactor
    : raw;
}

export function getRackFixedDailyCost(
  state: GameState,
  rack: RackState,
  city: City,
): number {
  const factor = state.ppaStatus === "active" ? PPA.tariffFactor : 1;
  return (
    city.rent +
    getRackTotalKW(state, rack) * 24 * city.tariff * factor * getPueFactor(state)
  );
}

export function getDataCenterCity(dc: DataCenterState): City {
  return getCity(dc.cityId);
}

/** All purchased non-home data centers. */
export function getPurchasedDataCenters(state: GameState): DataCenterState[] {
  return state.regions
    .map((region) => region.dataCenter)
    .filter((dc): dc is DataCenterState => dc !== null);
}

export interface RackMeta {
  dcId: string;
  rack: RackState;
  city: City;
  ambientBonusC: number;
  regionId: ContinentId;
  isHome: boolean;
  offline: boolean;
}

/** Resolve a rack by data center id: "hq" or a region id with a DC. */
export function getRackMeta(
  state: GameState,
  dcId: string,
): RackMeta | null {
  if (dcId === "hq") {
    const city = getCity(state.company.cityId);
    return {
      dcId: "hq",
      rack: state.rack,
      city,
      ambientBonusC: getRegionAmbientBonus(state, city.continent),
      regionId: city.continent,
      isHome: true,
      offline: isDcOffline(state, "hq"),
    };
  }
  const region = state.regions.find((item) => item.id === dcId);
  const dc = region?.dataCenter;
  if (!region || !dc) return null;
  return {
    dcId,
    rack: dc.rack,
    city: getCity(dc.cityId),
    ambientBonusC: getRegionAmbientBonus(state, region.id),
    regionId: region.id,
    isHome: false,
    offline: isDcOffline(state, region.id),
  };
}

export function getRackSlots(_state: GameState, dcId: string): number {
  return dcId === "hq" ? BALANCE.gpuSlots : REGION_ECONOMY.dcRack.slots;
}

export function getRackPowerMax(_state: GameState, dcId: string): number {
  return dcId === "hq"
    ? BALANCE.power.upgradedCapacityKW
    : REGION_ECONOMY.dcRack.upgradedPowerCapacityKW;
}

/** HQ rack fixed cost + every purchased DC rack cost, at today's tariff. */
export function getTotalFixedDailyCost(state: GameState): number {
  let total = getRackFixedDailyCost(
    state,
    state.rack,
    getCity(state.company.cityId),
  );
  for (const dc of getPurchasedDataCenters(state)) {
    total += getRackFixedDailyCost(state, dc.rack, getCity(dc.cityId));
  }
  return total;
}

/** Purchased DC compute; offline DCs contribute zero, heat waves add ambient. */
export function getTotalDataCenterCompute(state: GameState): number {
  return getPurchasedDataCenters(state).reduce((sum, dc) => {
    if (isDcOffline(state, dc.regionId)) return sum;
    return (
      sum +
      getRackEffectiveCompute(
        state,
        dc.rack,
        getCity(dc.cityId),
        getRegionAmbientBonus(state, dc.regionId),
      )
    );
  }, 0);
}

export { getDataCenterCost };
export type { CoolingId };
