import { BUSINESS } from "../data/m4";
import { monthlyToDailyChurn } from "./economy";
import { getStaffCount } from "./staff";
import type { GameState } from "./types";

/** Sales-led Business plan: needs at least one Sales staff. */
export function getSalesCount(state: GameState): number {
  return getStaffCount(state, "sales");
}

export function isBusinessUnlocked(state: GameState): boolean {
  return getSalesCount(state) >= BUSINESS.unlockSales;
}

/** Seat growth per day = base × sales staff × trust / 50. */
export function getBusinessSeatGrowth(state: GameState): number {
  return (
    (BUSINESS.baseSeatsPerDay * getSalesCount(state) * state.trust) /
    BUSINESS.trustDivisor
  );
}

export function getBusinessMonthlyChurn(): number {
  return monthlyToDailyChurn(BUSINESS.monthlyChurn);
}
