import { BALANCE } from "../data/balance";
import { getCity, type City } from "../data/cities";
import { getGpuTier } from "../data/gpus";
import { PPA } from "../data/m4";
import { getDataCenterCost } from "../data/regions";
import { EPSILON } from "./rng";
import { getRegionAmbientBonus, isDcOffline } from "./world";
import type { DataCenterState, GameState, RackState } from "./types";

export function getCoolingKCooling(cooling: RackState["cooling"]): number {
  return cooling === "crac" ? BALANCE.cooling.cracK : BALANCE.cooling.fanK;
}

export function getRackTotalKW(rack: RackState): number {
  return rack.gpus.reduce(
    (sum, gpu) => (gpu.enabled ? sum + getGpuTier(gpu.tier).kw : sum),
    0,
  );
}

export function getRackRawCompute(rack: RackState): number {
  return rack.gpus.reduce(
    (sum, gpu) => (gpu.enabled ? sum + getGpuTier(gpu.tier).compute : sum),
    0,
  );
}

export function getRackTemperatureC(
  rack: RackState,
  city: City,
  ambientBonusC = 0,
): number {
  return (
    city.ambientC +
    ambientBonusC +
    getRackTotalKW(rack) * getCoolingKCooling(rack.cooling)
  );
}

/** Rack compute after breaker, shutdown, and heat throttling. */
export function getRackEffectiveCompute(
  rack: RackState,
  city: City,
  ambientBonusC = 0,
): number {
  const raw = getRackRawCompute(rack);
  const breakerOk = rack.breakerOn && !rack.breakerTripped;
  const temp = getRackTemperatureC(rack, city, ambientBonusC);
  const shutdown = rack.rackShutdown || temp >= BALANCE.heat.shutdownAtC - EPSILON;
  if (!breakerOk || shutdown) return 0;
  return temp > BALANCE.heat.throttleAboveC + EPSILON
    ? raw * BALANCE.heat.throttleFactor
    : raw;
}

export function getRackFixedDailyCost(
  rack: RackState,
  city: City,
  tariffFactor = 1,
): number {
  return city.rent + getRackTotalKW(rack) * 24 * city.tariff * tariffFactor;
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

/** HQ rack fixed cost + every purchased DC rack cost, at today's tariff. */
export function getTotalFixedDailyCost(state: GameState): number {
  const factor = state.ppaStatus === "active" ? PPA.tariffFactor : 1;
  const home = getRackFixedDailyCost(state.rack, getCity(state.company.cityId), factor);
  const dcs = getPurchasedDataCenters(state).reduce(
    (sum, dc) =>
      sum + getRackFixedDailyCost(dc.rack, getDataCenterCity(dc), factor),
    0,
  );
  return home + dcs;
}

/** Purchased DC compute; offline DCs contribute zero, heat waves add ambient. */
export function getTotalDataCenterCompute(state: GameState): number {
  return getPurchasedDataCenters(state).reduce((sum, dc) => {
    if (isDcOffline(state, dc.regionId)) return sum;
    const bonus = getRegionAmbientBonus(state, dc.regionId);
    return sum + getRackEffectiveCompute(dc.rack, getDataCenterCity(dc), bonus);
  }, 0);
}

export { getDataCenterCost };
