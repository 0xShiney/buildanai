import type { PlanId } from "../game/types";

/**
 * Plan definitions are data-driven so Business and Enterprise can drop in
 * without UI rewrites.
 */
export interface PlanDef {
  id: PlanId;
  kind: "free" | "subscription" | "api";
  /** Compute weight per user, relative to one Free user at the default limit. */
  computeWeight: number;
  /** Monthly price for subscriptions. Input price per 1M tokens for API. */
  defaultPrice: number;
  minPrice: number;
  maxPrice: number;
  /** Daily message limit. Unused for API and Business. */
  defaultLimit: number;
  minLimit: number;
  maxLimit: number;
}

export const PLANS: readonly PlanDef[] = [
  {
    id: "free",
    kind: "free",
    computeWeight: 1,
    defaultPrice: 0,
    minPrice: 0,
    maxPrice: 0,
    defaultLimit: 20,
    minLimit: 1,
    maxLimit: 60,
  },
  {
    id: "plus",
    kind: "subscription",
    computeWeight: 2,
    defaultPrice: 10,
    minPrice: 1,
    maxPrice: 100,
    defaultLimit: 200,
    minLimit: 20,
    maxLimit: 1_000,
  },
  {
    id: "pro",
    kind: "subscription",
    computeWeight: 6,
    defaultPrice: 60,
    minPrice: 5,
    maxPrice: 400,
    defaultLimit: 2_000,
    minLimit: 200,
    maxLimit: 10_000,
  },
  {
    id: "api",
    kind: "api",
    computeWeight: 1,
    defaultPrice: 0.6,
    minPrice: 0,
    maxPrice: 10,
    defaultLimit: 0,
    minLimit: 0,
    maxLimit: 0,
  },
  {
    id: "business",
    kind: "subscription",
    computeWeight: 4,
    defaultPrice: 25,
    minPrice: 5,
    maxPrice: 200,
    defaultLimit: 0,
    minLimit: 0,
    maxLimit: 0,
  },
];

export function getPlan(id: PlanId): PlanDef {
  return PLANS.find((plan) => plan.id === id) ?? PLANS[0];
}

export const PLAN_ECONOMY = {
  daysPerMonth: 30,
  plusUnlockUsers: 1_000,
  proUnlockUsers: 5_000,
  plusShare: 0.025,
  proShare: 0.004,
  priceElasticity: 1.5,
  conversionSpeedPerDay: 0.12,
  maxPaidShareOfFree: 0.75,
  plusMonthlyChurn: 0.03,
  proMonthlyChurn: 0.02,
  proMinFlagshipScore: 40,
  freeLimitRef: 20,
  /** Real cash cost per compute unit served for one day. */
  computeCostPerUnitPerDay: 15,
  api: {
    baseCustomers: 20,
    perHype: 2,
    perScore: 3,
    inputTokensPerDay: 50_000,
    outputTokensPerDay: 150_000,
    defaultInputPrice: 0.6,
    defaultOutputPrice: 1.8,
    reliabilityUtilization: 0.9,
    reliabilityDays: 3,
    reliabilityChurn: 0.1,
    minScore: 40,
    minHype: 30,
  },
} as const;
