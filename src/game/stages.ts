import { ENDINGS, FUNDING, STAGES, STAGE_SCORE } from "../data/m4";
import { getMetrics } from "./derived";
import { getPlanEconomy } from "./economy";
import { pushNewsItem, pushNotice, roundMoney } from "./events";
import { getLeaderboard } from "./leaderboard";
import { EPSILON, hashString } from "./rng";
import type { EndingId, GameState, StageId } from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getStageIndex(stage: StageId): number {
  return Math.max(0, STAGES.findIndex((item) => item.id === stage));
}

/** Rival action frequency multiplier for the player's current stage. */
export function getStageRivalActivity(stage: StageId): number {
  return STAGES[getStageIndex(stage)].rivalActivity;
}

/** Investor valuation from users, daily revenue, benchmark score, and hype. */
export function getValuation(state: GameState): number {
  const v = FUNDING.valuation;
  const revenue = getMetrics(state).dailyRevenue;
  const raw =
    Math.max(0, state.users) * v.perUser +
    Math.max(0, revenue) * v.revenueMultiple +
    Math.max(0, state.stats.bestScore) ** 2 * v.scoreSqPerPoint +
    Math.max(0, state.hype) * v.hypeValue;
  return Math.round(raw);
}

/** Stage score: users, daily revenue, and valuation, each normalized. */
export function getStageScore(state: GameState): number {
  const valuation = getValuation(state);
  const revenue = getMetrics(state).dailyRevenue;
  return (
    Math.max(0, state.users) / STAGE_SCORE.usersDivisor +
    Math.max(0, revenue) / STAGE_SCORE.revenueDivisor +
    valuation / STAGE_SCORE.valuationDivisor
  );
}

/** The stage the player qualifies for right now (IPO stays once reached). */
export function computeStage(state: GameState): StageId {
  if (state.stage === "ipo") return "ipo";
  const score = getStageScore(state);
  let best: StageId = "garage";
  for (const stage of STAGES) {
    if (stage.id === "ipo") continue;
    if (score + EPSILON >= stage.minScore) best = stage.id;
  }
  // Never move backwards.
  return getStageIndex(best) > getStageIndex(state.stage) ? best : state.stage;
}

/** Stage-ups are news-feed moments. Mutates the draft state. */
export function updateStage(state: GameState): void {
  const next = computeStage(state);
  if (next === state.stage) return;
  state.stage = next;
  pushNotice(state, "good", "stage.up");
  pushNewsItem(state, "stage", { stage: next });
}

/** Slow sine market mood: swings the IPO raise ±30% from the seeded RNG. */
export function getMarketMood(state: GameState): number {
  const { moodSwing, moodPeriodDays } = FUNDING.ipo;
  const phase = ((hashString(String(state.seed)) % 1000) / 1000) * Math.PI * 2;
  return 1 + moodSwing * Math.sin((state.day / moodPeriodDays) * Math.PI * 2 + phase);
}

export interface IpoReadiness {
  valuation: number;
  dailyRevenue: number;
  trust: number;
  valuationOk: boolean;
  revenueOk: boolean;
  trustOk: boolean;
  ready: boolean;
  mood: number;
  raise: number;
}

/** Cheap check without metrics, used by UI and gating. */
export function getIpoReadiness(state: GameState): IpoReadiness {
  const ipo = FUNDING.ipo;
  const valuation = getValuation(state);
  const dailyRevenue = getMetrics(state).dailyRevenue;
  const trust = state.trust;
  const valuationOk = valuation + EPSILON >= ipo.minValuation;
  const revenueOk = dailyRevenue + EPSILON >= ipo.minRevenue;
  const trustOk = trust + EPSILON >= ipo.minTrust;
  const mood = getMarketMood(state);
  const raise = roundMoney(valuation * ipo.raiseMultiple * mood);
  return {
    valuation,
    dailyRevenue,
    trust,
    valuationOk,
    revenueOk,
    trustOk,
    ready: valuationOk && revenueOk && trustOk,
    mood,
    raise,
  };
}

export function getMonthlyMargin(state: GameState): number {
  const economy = getPlanEconomy(state);
  if (economy.totalRevenue <= EPSILON) return 0;
  return economy.totalMargin / economy.totalRevenue;
}

/**
 * Ending at IPO:
 * - Most trusted: trust ≥ 85 and ≥ 3 active Enterprise contracts.
 * - Smartest: highest benchmark score in the world (rank 1).
 * - Most profitable: daily revenue ≥ $25k and margin ≥ 45%.
 * Falls back to the closest fit so every IPO gets an ending.
 */
export function evaluateEnding(state: GameState): EndingId {
  const board = getLeaderboard(state);
  const economy = getPlanEconomy(state);
  const margin = getMonthlyMargin(state);
  const contracts = state.enterpriseContracts.length;

  const trusted =
    state.trust + EPSILON >= ENDINGS.trustedTrust &&
    contracts >= ENDINGS.trustedContracts;
  const smartest =
    board.playerScore > EPSILON && board.playerRank <= ENDINGS.smartestRank;
  const profitable =
    economy.totalRevenue + EPSILON >= ENDINGS.profitableRevenue &&
    margin + EPSILON >= ENDINGS.profitableMargin;

  if (trusted) return "trusted";
  if (smartest) return "smartest";
  if (profitable) return "profitable";
  if (board.playerRank <= 3) return "smartest";
  if (state.trust >= 70 && contracts >= 1) return "trusted";
  return "profitable";
}

export function clampBoardTrust(value: number): number {
  return clamp(value, 0, 100);
}
