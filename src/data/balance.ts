import type { FundingTierId, GpuTierId } from "../game/types";

/**
 * Every general balance number lives here. Plan pricing numbers live in
 * plans.ts, rival labs in competitors.ts.
 * One game day is 2 seconds at 1x. One tick is one game day.
 */
export const BALANCE = {
  startingCash: 20_000,
  inventoryAtStart: ["t1"] as GpuTierId[],
  gpuSlots: 4,
  power: {
    baseCapacityKW: 2.0,
    upgradedCapacityKW: 4.0,
    upgradeCost: 2_000,
  },
  cooling: {
    fanK: 30,
    cracK: 18,
    cracCost: 3_000,
  },
  heat: {
    throttleAboveC: 80,
    throttleFactor: 0.6,
    shutdownAtC: 95,
  },
  split: {
    /** Training share of compute, in percent, while a run and a live model coexist. */
    defaultTrainingShare: 50,
    tutorialLoadThreshold: 0.8,
  },
  training: {
    decisionsPerRun: 2,
    firstThresholdMin: 0.2,
    firstThresholdMax: 0.45,
    secondThresholdMin: 0.55,
    secondThresholdMax: 0.8,
    randomScoreSwing: 3,
    rollbackWorkFactor: 1.1,
    cleanWorkFactor: 1.15,
    rollbackWorkPercent: 10,
    cleanWorkPercent: 15,
    continueSpikeChance: 0.5,
    continueSpikePenalty: 6,
    cleanBonus: 4,
    ignorePenalty: 3,
  },
  users: {
    baseGrowth: 0.08,
    minGrowth: 5,
    overloadChurn: 0.03,
    migrationDipDays: 2,
    migrationDipFactor: 0.9,
  },
  demand: {
    usersDivisor: 2_000,
  },
  funding: {
    expiryDays: 10,
    tiers: [
      { id: "seed" as FundingTierId, threshold: 500, amount: 10_000 },
      { id: "growth" as FundingTierId, threshold: 2_000, amount: 25_000 },
      { id: "scale" as FundingTierId, threshold: 8_000, amount: 75_000 },
    ],
  },
  loan: {
    negativeDaysLimit: 10,
    bridgeAmount: 10_000,
  },
  goal: {
    users: 8_000,
  },
  latency: {
    baseMs: 180,
    utilMs: 120,
    overloadBaseMs: 420,
    overloadPerDayMs: 140,
    overloadMaxExtraMs: 1_500,
  },
  hype: {
    start: 0,
    max: 100,
    decayPerDay: 3,
    growthBase: 0.5,
    growthPerHype: 0.01,
    bubbleAbove: 80,
    bubbleGrowthFactor: 1.25,
    churnPenalty: 0.2,
    bubbleChurnPenalty: 0.4,
    disappointmentDays: 7,
    trustStart: 50,
    trustPenalty: 15,
    teaser: { cost: 500, hype: 15 },
    demoDay: { cost: 2_000, hype: 20 },
    announce: { hype: 15, onTimeHype: 25, days: [7, 14, 30] as readonly number[] },
    release: { minHype: 10, maxHype: 30, center: 15, perPoint: 3 },
    topThreeHype: 10,
    priceDrop: { hype: 5, cooldownDays: 7 },
  },
  distillation: {
    workFraction: 0.1,
    weightDivisor: 4,
    scoreFactor: 0.8,
    idleDrainPerModel: 0.25,
    deprecateChurn: 0.05,
    tutorialServingCostRatio: 0.4,
  },
  leaderboard: {
    frontierScore: 40,
    driftPerWeek: 2,
    driftEveryDays: 7,
    firstCompetitorReleaseDay: 5,
    topThreeBonus: 10,
  },
  daySecondsAt1x: 2,
  maxNotices: 30,
} as const;

export const TICK_INTERVAL_MS_AT_1X = BALANCE.daySecondsAt1x * 1_000;
