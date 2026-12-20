import { FLYWHEEL } from "../data/m3";
import type { GameState } from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Opt-in share of users. Forced collection sets it to 100%. */
export function getOptInRate(state: GameState): number {
  if (state.forcedCollection) return 1;
  return clamp(
    FLYWHEEL.trustOffset + state.trust / FLYWHEEL.trustDivisor,
    0,
    1,
  );
}

export function getOptInUsers(state: GameState): number {
  return Math.max(0, state.users) * getOptInRate(state);
}

/**
 * Data-quality bonus for the next training run:
 * min(15, optInUsers / 1000), doubled while forced collection is on.
 */
export function getFlywheelBonus(state: GameState): number {
  const base = Math.min(
    FLYWHEEL.cap,
    getOptInUsers(state) / FLYWHEEL.usersDivisor,
  );
  return state.forcedCollection ? base * FLYWHEEL.forcedMultiplier : base;
}
