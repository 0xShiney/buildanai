import { getGpuTier } from "../data/gpus";
import { CLOUD_RENTAL } from "../data/m3";
import type { GameState } from "./types";

function ownedRawCompute(state: GameState): number {
  const racks = [
    state.rack,
    ...state.regions
      .map((region) => region.dataCenter?.rack)
      .filter((rack): rack is NonNullable<typeof rack> => Boolean(rack)),
  ];
  return racks.reduce(
    (sum, rack) =>
      sum +
      rack.gpus.reduce(
        (rackSum, gpu) =>
          gpu.enabled ? rackSum + getGpuTier(gpu.tier).compute : rackSum,
        0,
      ),
    0,
  );
}

/** Rented compute cap: 2× owned enabled rack compute, in whole compute-days. */
export function getCloudCap(state: GameState): number {
  return Math.floor(
    ownedRawCompute(state) * CLOUD_RENTAL.maxMultipleOfOwned + 1e-9,
  );
}

/** Rented compute actually in the pool (never above the current cap). */
export function getEffectiveCloudCompute(state: GameState): number {
  return Math.min(Math.max(0, state.cloudCompute), getCloudCap(state));
}

export function getCloudDailyCost(state: GameState): number {
  return getEffectiveCloudCompute(state) * CLOUD_RENTAL.costPerComputeDay;
}
