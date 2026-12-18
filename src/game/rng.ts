import type { GameState } from "./types";

/** A small floating-point tolerance for balance threshold checks. */
export const EPSILON = 1e-9;

/**
 * Pure, stateless random draw. The counter is stored in GameState, so a save
 * replays every random event in the same order.
 */
export function randomAt(seed: number, counter: number): number {
  let t = (seed + Math.imul((counter + 1) >>> 0, 0x9e3779b1)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
}

/** Draw one random number from the state and advance its counter. */
export function nextRandom(state: GameState): number {
  const value = randomAt(state.seed, state.rngCounter);
  state.rngCounter += 1;
  return value;
}

/** Uniform float in [min, max). */
export function nextBetween(
  state: GameState,
  min: number,
  max: number,
): number {
  return min + (max - min) * nextRandom(state);
}

/** Uniform integer in [min, max], inclusive. */
export function nextInt(state: GameState, min: number, max: number): number {
  return min + Math.floor(nextRandom(state) * (max - min + 1));
}

export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 1;
  const value = Math.floor(seed) >>> 0;
  return value === 0 ? 1 : value;
}

/** Stable string hash, used for render-only noise such as the loss curve. */
export function hashString(value: string): number {
  let h = 2_166_136_261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16_777_619);
  }
  return h >>> 0;
}
