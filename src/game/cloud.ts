import { getGpuTier } from "../data/gpus";
import { CLOUD_RENTAL } from "../data/m3";
import type { GameState } from "./types";

function ownedRawCompute(state: GameState): number {
  return state.rack.gpus.reduce(
    (sum, gpu) => (gpu.enabled ? sum + getGpuTier(gpu.tier).compute : sum),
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
