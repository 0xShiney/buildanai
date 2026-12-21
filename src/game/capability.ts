import { RED_TEAM } from "../data/m3";
import { getModelTier } from "../data/models";
import { pushNotice, roundMoney } from "./events";
import { RESEARCH } from "../data/research";
import { cloneState } from "./state";
import { syncTutorial } from "./tutorial";
import { getBenchmarkHackerCount, getSafetyStaffCount } from "./staff";
import type { GameState, ModelId, ModelRecord } from "./types";

export function roundGap(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Raw gap debt at training completion, before post-training safety share:
 * max(0, (90 − quality) / 10) + hackers × 3 − safety staff × 2.
 */
export function computeGapBase(
  quality: number,
  hackerCount: number,
  safetyStaffCount: number,
): number {
  const qualityDebt = Math.max(
    0,
    (RED_TEAM.qualityBase - quality) / RED_TEAM.qualityDivisor,
  );
  return (
    qualityDebt +
    hackerCount * RED_TEAM.hackerGap -
    Math.min(safetyStaffCount, 3) * RED_TEAM.safetyStaffGapReduction
  );
}

/** Apply the post-training safety share to the gap debt. */
export function gapAfterSafety(gapBase: number, safetyShare: number): number {
  return roundGap(
    Math.max(0, gapBase - safetyShare * RED_TEAM.safetyShareGapReduction),
  );
}

/** Red team cost: 10% of the tier's training work, billed as compute-days. */
export function getRedTeamCost(tierId: ModelId): number {
  const tier = getModelTier(tierId);
  return roundMoney(
    tier.work * RED_TEAM.workFraction * RED_TEAM.computeDayCost,
  );
}

/** Recompute gap and true capability after safety share or red team changes. */
export function refreshCapability(model: ModelRecord): void {
  const base = model.gapBase ?? 0;
  const share = model.safetyShare ?? RED_TEAM.defaultSafetyShare;
  let gap = gapAfterSafety(base, share);
  if (model.redTeamDone) gap = roundGap(gap * RED_TEAM.gapFactor);
  model.gap = gap;
  model.trueCapability = Math.round((model.score - gap) * 10) / 10;
}

/** Post-training safety vs capability choice. Allowed before release. */
export function setModelSafetyShare(
  state: GameState,
  modelId: string,
  safetyShare: number,
): GameState {
  if (!RED_TEAM.safetyShares.includes(safetyShare)) return state;
  const model = state.models.find((item) => item.id === modelId);
  if (!model || model.status !== "trained" || model.deprecated) return state;
  if ((model.safetyShare ?? RED_TEAM.defaultSafetyShare) === safetyShare) {
    return state;
  }

  const s = cloneState(state);
  const target = s.models.find((item) => item.id === modelId);
  if (!target) return state;
  target.safetyShare = safetyShare;
  refreshCapability(target);
  syncTutorial(s);
  return s;
}

/**
 * Optional pre-release red team eval. Costs 10% of the model's training work
 * as compute, reveals true capability, and cuts the gap in half.
 */
export function redTeamEval(state: GameState, modelId: string): GameState {
  const model = state.models.find((item) => item.id === modelId);
  if (!model || model.status !== "trained" || model.deprecated) return state;
  if (model.redTeamDone) return state;
  const cost = getRedTeamCost(model.tierId);
  if (state.cash + 1e-9 < cost) return state;

  const s = cloneState(state);
  const target = s.models.find((item) => item.id === modelId);
  if (!target) return state;
  s.cash = roundMoney(s.cash - cost);
  target.redTeamDone = true;
  target.trueCapabilityRevealed = true;
  refreshCapability(target);
  s.stats.redTeamEvals += 1;
  s.research.rp += RESEARCH.rpRedTeam;
  s.research.totalRpEarned += RESEARCH.rpRedTeam;
  pushNotice(s, "good", "redteam.done", {
    cost,
    gap: target.gap ?? 0,
  });
  syncTutorial(s);
  return s;
}

export function getResearcherScoreMultiplier(researcherBonus: number): number {
  return 1 + Math.min(RED_TEAM.researcherScoreCap, researcherBonus);
}

export function getHackerScoreBonus(state: GameState): number {
  return getBenchmarkHackerCount(state) * RED_TEAM.hackerScoreBonus;
}

export function getHackerGapDebt(state: GameState): number {
  return getBenchmarkHackerCount(state) * RED_TEAM.hackerGap;
}

export function getSafetyGapDebt(state: GameState): number {
  return getSafetyStaffCount(state) * RED_TEAM.safetyStaffGapReduction;
}
