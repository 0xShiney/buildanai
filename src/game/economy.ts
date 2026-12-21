import { BALANCE } from "../data/balance";
import { BUSINESS } from "../data/m4";
import { PLANS, PLAN_ECONOMY, getPlan } from "../data/plans";
import {
  getEnterpriseReservedCompute,
  getEnterpriseRevenue,
} from "./enterprise";
import { getTotalFixedDailyCost } from "./infrastructure";
import {
  getPriceWarConversionFactor,
  getPriceWarPriceFactor,
} from "./market";
import { getApiCustomerMult, getInferenceWeightFactor } from "./research";
import { EPSILON } from "./rng";
import { getFreeServingModel, getLiveModel } from "./serving";
import type { GameState, PlanId } from "./types";

export interface PlanLine {
  id: PlanId;
  users: number;
  dailyRevenue: number;
  computeDemand: number;
  computeShare: number;
  dailyComputeCost: number;
  margin: number;
}

export interface EnterpriseEconomy {
  revenue: number;
  /** Dedicated compute reserved by private-deploy contracts. */
  demand: number;
  cost: number;
  margin: number;
  contracts: number;
}

export interface PlanEconomy {
  lines: Record<PlanId, PlanLine>;
  totalRevenue: number;
  totalComputeCost: number;
  totalMargin: number;
  /** Shared self-serve plan demand (Free, Plus, Pro, API, Business). */
  sharedDemand: number;
  /** All inference demand: shared plans plus dedicated Enterprise compute. */
  totalDemand: number;
  enterprise: EnterpriseEconomy;
  flagshipScore: number;
  flagshipWeight: number;
  freeServingWeight: number;
  /** Free-plan share of today's compute cost. */
  servingCost: number;
  /** What the Free plan would cost if it used the flagship instead. */
  flagshipServingCost: number;
  servingCostRatio: number;
  flagshipServingCostRatio: number;
  freeGrowthFactor: number;
  proUnlocked: boolean;
  apiUnlocked: boolean;
}

export function getPlanUsers(state: GameState, plan: PlanId): number {
  switch (plan) {
    case "free":
      return state.users;
    case "plus":
      return state.plans.plusUsers;
    case "pro":
      return state.plans.proUsers;
    case "api":
      return state.plans.apiCustomers;
    case "business":
      return state.plans.businessSeats;
  }
}

/** Daily equivalent of a monthly churn rate. */
export function monthlyToDailyChurn(monthly: number): number {
  return 1 - Math.pow(1 - monthly, 1 / PLAN_ECONOMY.daysPerMonth);
}

/** planUsers ∝ (refPrice / price)^1.5 */
export function getPriceElasticity(price: number, refPrice: number): number {
  if (price <= EPSILON) return Number.POSITIVE_INFINITY;
  return Math.pow(refPrice / price, PLAN_ECONOMY.priceElasticity);
}

/** Free message limit: default 20 gives 1.0×, lower limits slow growth. */
export function getFreeGrowthFactor(state: GameState): number {
  return state.plans.freeLimit / PLAN_ECONOMY.freeLimitRef;
}

export function isPlusUnlocked(state: GameState): boolean {
  return state.plansUnlocked;
}

export function isProUnlocked(state: GameState): boolean {
  const peak = Math.max(state.stats.peakUsers, state.users);
  return peak + EPSILON >= PLAN_ECONOMY.proUnlockUsers;
}

export function isApiUnlocked(
  state: GameState,
  flagshipScore = getLiveModel(state)?.score ?? 0,
): boolean {
  const { minScore, minHype } = PLAN_ECONOMY.api;
  return (
    flagshipScore + EPSILON >= minScore &&
    (state.hype + EPSILON >= minHype || state.stats.apiUnlocked)
  );
}

/** Pricing panel unlock: Plus users, Pro users, or an API-capable model. */
export function isPricingUnlocked(state: GameState): boolean {
  if (state.plansUnlocked || isProUnlocked(state)) return true;
  const flagshipScore = getLiveModel(state)?.score ?? 0;
  const { minScore, minHype } = PLAN_ECONOMY.api;
  return flagshipScore + EPSILON >= minScore && state.hype + EPSILON >= minHype;
}

function getFixedDailyCost(state: GameState): number {
  // HQ rack fixed cost + every purchased data center rack.
  return getTotalFixedDailyCost(state);
}

/** Daily customer targets for each paid plan at current prices and hype. */
export function getPlanTargets(
  state: GameState,
  flagshipScore = getLiveModel(state)?.score ?? 0,
): { plus: number; pro: number; api: number } {
  const plusDef = getPlan("plus");
  const proDef = getPlan("pro");
  const maxShare = PLAN_ECONOMY.maxPaidShareOfFree;
  const free = Math.max(0, state.users);

  let plus = 0;
  if (isPlusUnlocked(state)) {
    const effectivePrice =
      state.plans.plusPrice * getPriceWarPriceFactor(state, "plus");
    const elasticity = getPriceElasticity(
      effectivePrice,
      plusDef.defaultPrice,
    );
    const conversion = getPriceWarConversionFactor(state, "plus");
    plus = Math.min(
      free * PLAN_ECONOMY.plusShare * elasticity * conversion,
      free * maxShare,
    );
  }

  let pro = 0;
  if (
    isProUnlocked(state) &&
    flagshipScore + EPSILON >= PLAN_ECONOMY.proMinFlagshipScore
  ) {
    const effectivePrice =
      state.plans.proPrice * getPriceWarPriceFactor(state, "pro");
    const elasticity = getPriceElasticity(
      effectivePrice,
      proDef.defaultPrice,
    );
    const conversion = getPriceWarConversionFactor(state, "pro");
    pro = Math.min(
      free * PLAN_ECONOMY.proShare * elasticity * conversion,
      free * maxShare,
    );
  }

  let api = 0;
  if (isApiUnlocked(state, flagshipScore)) {
    const { baseCustomers, perHype, perScore } = PLAN_ECONOMY.api;
    const raw =
      (baseCustomers + state.hype * perHype + flagshipScore * perScore) *
      getApiCustomerMult(state);
    const conversion = getPriceWarConversionFactor(state, "api");
    api = Math.min(raw * conversion, Math.max(baseCustomers, free));
  }

  return { plus, pro, api };
}

/**
 * Daily revenue, compute demand, and margin for every plan. Compute cost is
 * real cash: demand × compute rate, plus today's fixed rack cost allocated by
 * each plan's share of inference demand. Enterprise adds contract revenue and
 * dedicated compute for private deployments; Business sells seats.
 */
export function getPlanEconomy(state: GameState): PlanEconomy {
  const flagship = getLiveModel(state);
  const freeServing = getFreeServingModel(state);
  const weightFactor = getInferenceWeightFactor(state);
  const flagshipWeight = (flagship?.inferenceWeight ?? 0) * weightFactor;
  const freeServingWeight = (freeServing?.inferenceWeight ?? 0) * weightFactor;
  const flagshipScore = flagship?.score ?? 0;
  const divisor = BALANCE.demand.usersDivisor;
  const growthFactor = getFreeGrowthFactor(state);
  const plusDef = getPlan("plus");
  const proDef = getPlan("pro");

  const freeDemand =
    (state.users * freeServingWeight * growthFactor) / divisor;
  const plusDemand = flagship
    ? (state.plans.plusUsers *
        plusDef.computeWeight *
        (state.plans.plusLimit / plusDef.defaultLimit) *
        flagshipWeight) /
      divisor
    : 0;
  const proModelWeight = state.plans.proFlagship
    ? flagshipWeight
    : freeServingWeight;
  const proDemand = flagship
    ? (state.plans.proUsers *
        proDef.computeWeight *
        (state.plans.proLimit / proDef.defaultLimit) *
        proModelWeight) /
      divisor
    : 0;
  const apiDemand = flagship
    ? (state.plans.apiCustomers * flagshipWeight) / divisor
    : 0;
  const businessDemand = flagship
    ? (state.plans.businessSeats *
        BUSINESS.computeWeight *
        freeServingWeight *
        growthFactor) /
      divisor
    : 0;

  const sharedDemand =
    freeDemand + plusDemand + proDemand + apiDemand + businessDemand;
  const enterpriseReserved = flagship
    ? getEnterpriseReservedCompute(state)
    : 0;
  const totalDemand = sharedDemand + enterpriseReserved;

  const fixedCost = getFixedDailyCost(state);
  const rate = PLAN_ECONOMY.computeCostPerUnitPerDay;
  const variableCost = totalDemand * rate;
  const totalComputeCost = fixedCost + variableCost;

  const { inputTokensPerDay, outputTokensPerDay } = PLAN_ECONOMY.api;
  const plusPrice =
    state.plans.plusPrice * getPriceWarPriceFactor(state, "plus");
  const proPrice = state.plans.proPrice * getPriceWarPriceFactor(state, "pro");
  const apiPriceFactor = getPriceWarPriceFactor(state, "api");
  const apiInputPrice = state.plans.apiInputPrice * apiPriceFactor;
  const apiOutputPrice = state.plans.apiOutputPrice * apiPriceFactor;
  const planRevenues: Record<PlanId, number> = {
    free: 0,
    plus: (state.plans.plusUsers * plusPrice) / PLAN_ECONOMY.daysPerMonth,
    pro: (state.plans.proUsers * proPrice) / PLAN_ECONOMY.daysPerMonth,
    api:
      (state.plans.apiCustomers *
        (inputTokensPerDay * apiInputPrice +
          outputTokensPerDay * apiOutputPrice)) /
      1_000_000,
    business:
      (state.plans.businessSeats * state.plans.businessPrice) /
      PLAN_ECONOMY.daysPerMonth,
  };

  const demands: Record<PlanId, number> = {
    free: freeDemand,
    plus: plusDemand,
    pro: proDemand,
    api: apiDemand,
    business: businessDemand,
  };

  const lines = {} as Record<PlanId, PlanLine>;
  let planRevenue = 0;
  for (const plan of PLANS) {
    const demand = demands[plan.id];
    const share = totalDemand > EPSILON ? demand / totalDemand : 0;
    const fixedShare =
      totalDemand > EPSILON
        ? fixedCost * share
        : plan.id === "free"
          ? fixedCost
          : 0;
    const cost = demand * rate + fixedShare;
    const revenue = planRevenues[plan.id];
    planRevenue += revenue;
    lines[plan.id] = {
      id: plan.id,
      users: getPlanUsers(state, plan.id),
      dailyRevenue: revenue,
      computeDemand: demand,
      computeShare: share,
      dailyComputeCost: cost,
      margin: revenue - cost,
    };
  }

  const enterpriseRevenue = getEnterpriseRevenue(state);
  const enterpriseShare =
    totalDemand > EPSILON ? enterpriseReserved / totalDemand : 0;
  const enterpriseCost = enterpriseReserved * rate + fixedCost * enterpriseShare;
  const enterprise: EnterpriseEconomy = {
    revenue: enterpriseRevenue,
    demand: enterpriseReserved,
    cost: enterpriseCost,
    margin: enterpriseRevenue - enterpriseCost,
    contracts: state.enterpriseContracts.length,
  };

  const totalRevenue = planRevenue + enterpriseRevenue;

  // "Before" serving cost: same state, but Free served by the flagship.
  const freeFlagshipDemand =
    (state.users * flagshipWeight * growthFactor) / divisor;
  const flagshipTotalDemand =
    totalDemand - freeDemand + freeFlagshipDemand;
  const flagshipServingCost =
    flagshipTotalDemand > EPSILON
      ? freeFlagshipDemand * rate +
        fixedCost * (freeFlagshipDemand / flagshipTotalDemand)
      : fixedCost;

  const servingCost = lines.free.dailyComputeCost;
  return {
    lines,
    totalRevenue,
    totalComputeCost,
    totalMargin: totalRevenue - totalComputeCost,
    sharedDemand,
    totalDemand,
    enterprise,
    flagshipScore,
    flagshipWeight,
    freeServingWeight,
    servingCost,
    flagshipServingCost,
    servingCostRatio: totalRevenue > EPSILON ? servingCost / totalRevenue : 0,
    flagshipServingCostRatio:
      totalRevenue > EPSILON ? flagshipServingCost / totalRevenue : 0,
    freeGrowthFactor: growthFactor,
    proUnlocked: isProUnlocked(state),
    apiUnlocked: isApiUnlocked(state, flagshipScore),
  };
}
