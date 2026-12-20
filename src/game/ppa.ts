import { getCity } from "../data/cities";
import { PPA, STAGES } from "../data/m4";
import { getGpuTier } from "../data/gpus";
import { getPurchasedDataCenters } from "./infrastructure";
import type { GameState } from "./types";

/** Nuclear PPA: cheap power for every owned rack once the build is done. */
export function isPpaActive(state: GameState): boolean {
  return state.ppaStatus === "active";
}

export function getTariffFactor(state: GameState): number {
  return isPpaActive(state) ? PPA.tariffFactor : 1;
}

export function getEffectiveTariff(state: GameState, cityId: string): number {
  return getCity(cityId).tariff * getTariffFactor(state);
}

/** The PPA unlocks at the Frontier lab stage, and only once. */
export function isPpaAvailable(state: GameState): boolean {
  if (state.ppaStatus !== "none") return false;
  const unlockIndex = STAGES.findIndex((stage) => stage.id === PPA.unlockStage);
  const current = STAGES.findIndex((stage) => stage.id === state.stage);
  return current >= unlockIndex;
}

/** Daily power bill today and what it would be with the PPA tariff. */
export function getPowerBill(state: GameState): { current: number; withPpa: number } {
  const racks = [
    { rack: state.rack, cityId: state.company.cityId },
    ...getPurchasedDataCenters(state).map((dc) => ({
      rack: dc.rack,
      cityId: dc.cityId,
    })),
  ];
  let current = 0;
  let withPpa = 0;
  for (const { rack, cityId } of racks) {
    const kw = rack.gpus.reduce(
      (sum, gpu) => (gpu.enabled ? sum + getGpuTier(gpu.tier).kw : sum),
      0,
    );
    const tariff = getCity(cityId).tariff;
    current += kw * 24 * tariff;
    withPpa += kw * 24 * tariff * PPA.tariffFactor;
  }
  return { current, withPpa };
}
