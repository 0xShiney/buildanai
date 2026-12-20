import { BALANCE } from "../data/balance";
import { BOARD } from "../data/m4";
import { pushNotice } from "./events";
import { clampBoardTrust } from "./stages";
import type { GameState } from "./types";

export function clampHype(value: number): number {
  return Math.max(0, Math.min(BALANCE.hype.max, value));
}

/** Add (or remove) hype, clamped to 0–100. Mutates the draft state. */
export function addHype(state: GameState, amount: number): void {
  state.hype = clampHype(state.hype + amount);
}

/** Free-growth (and API growth) multiplier: 0.5 at 0 hype, 1.0 at 50 hype. */
export function getGrowthMultiplier(state: GameState): number {
  const base =
    BALANCE.hype.growthBase + state.hype * BALANCE.hype.growthPerHype;
  return state.hype > BALANCE.hype.bubbleAbove
    ? base * BALANCE.hype.bubbleGrowthFactor
    : base;
}

export function isHypeBubble(state: GameState): boolean {
  return state.hype > BALANCE.hype.bubbleAbove;
}

export function getDisappointmentChurn(state: GameState): number {
  return state.disappointment.daysLeft > 0 ? state.disappointment.churn : 0;
}

/**
 * Overpromising: hype drops to 0, all plans take extra churn for 7 days, and
 * trust loses 15. A disappointment during a hype bubble doubles the churn.
 * Mutates the draft state.
 */
export function triggerDisappointment(state: GameState): void {
  const bubble = isHypeBubble(state);
  state.hype = 0;
  state.disappointment = {
    daysLeft: BALANCE.hype.disappointmentDays,
    churn: bubble
      ? BALANCE.hype.bubbleChurnPenalty
      : BALANCE.hype.churnPenalty,
  };
  state.trust = Math.max(0, state.trust - BALANCE.hype.trustPenalty);
  state.boardTrust = clampBoardTrust(
    state.boardTrust - BOARD.disappointmentPenalty,
  );
  state.stats.disappointments += 1;
  pushNotice(state, "bad", "hype.disappointment");
  pushNotice(state, "warn", "board.disappointment", {
    trust: BOARD.disappointmentPenalty,
  });
}

export function decayHype(state: GameState): void {
  state.hype = clampHype(state.hype - BALANCE.hype.decayPerDay);
}

/** Release hype from 10 to 30, based on score vs the pre-run projection. */
export function getReleaseHypeBonus(score: number, baseScore: number): number {
  const { minHype, maxHype, center, perPoint } = BALANCE.hype.release;
  const raw = center + (score - baseScore) * perPoint;
  return Math.max(minHype, Math.min(maxHype, Math.round(raw)));
}
