import type { GameState, PaidPlanId } from "./types";

/** Effective price multiplier for a paid plan during a matched price war. */
export function getPriceWarPriceFactor(state: GameState, plan: PaidPlanId): number {
  const active = state.priceWars.filter(
    (war) => war.segment === plan && war.daysLeft > 0 && war.matched,
  );
  if (active.length === 0) return 1;
  return Math.min(...active.map((war) => 1 - war.cutPct));
}

/** Conversion multiplier for a paid plan while an unmatched price war runs. */
export function getPriceWarConversionFactor(state: GameState, plan: PaidPlanId): number {
  const active = state.priceWars.filter(
    (war) => war.segment === plan && war.daysLeft > 0 && !war.matched,
  );
  if (active.length === 0) return 1;
  return Math.max(...active.map((war) => 1 - war.cutPct));
}

/** Free growth multiplier from active open-weights waves. */
export function getOpenWeightsGrowthFactor(state: GameState): number {
  const active = state.openWeightsWaves.filter((wave) => wave.daysLeft > 0);
  if (active.length === 0) return 1;
  return active.reduce((factor, wave) => factor * (1 - wave.growthPenalty), 1);
}
