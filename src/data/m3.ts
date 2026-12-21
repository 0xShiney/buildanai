/**
 * Milestone 3 balance: trust, incidents, red team eval, data flywheel, cloud
 * rental, and rival actions. All numbers live here.
 */
export const TRUST = {
  min: 0,
  max: 100,
  /** churnMultiplier = churnBase + (100 − trust) / churnDivisor */
  churnBase: 0.5,
  churnDivisor: 100,
  postmortem: {
    trustGain: 5,
    cost: 1_000,
    hypePenalty: 5,
  },
  deny: {
    leakChance: 0.3,
    leakTrustPenalty: 10,
  },
  deprecatePenalty: 5,
  openWeightsGain: 10,
} as const;

export const INCIDENTS = {
  /** p = gap × gapChance + (1 − safetyCoverage) × baseChance */
  gapChancePerPoint: 0.002,
  baseChance: 0.001,
  safetyStaffCap: 3,
  safetyChanceReduction: 0.3,
  weights: {
    jailbreak: 0.3,
    hallucination: 0.3,
    lawsuit: 0.15,
    outage: 0.25,
  },
  jailbreak: { trustLoss: 10, userLossPct: 0.05 },
  hallucination: { trustLoss: 10 },
  lawsuit: { trustLoss: 15, fine: 5_000 },
  outage: {
    trustLossPerHour: 5,
    baseHours: 3,
    hoursReductionPerSre: 1,
    minHours: 1,
    sreCap: 2,
  },
} as const;

export const RED_TEAM = {
  /** Cost = 10% of the model's training work as compute-days. */
  workFraction: 0.1,
  computeDayCost: 15,
  gapFactor: 0.5,
  /** Post-training safety share choices. */
  safetyShares: [0, 0.5, 1] as readonly number[],
  defaultSafetyShare: 0.5,
  /** gap = max(0, max(0, (90 − quality) / 10) + hackers × 3 − share × 0.2 − safety × 2) */
  qualityBase: 90,
  qualityDivisor: 10,
  hackerGap: 3,
  hackerScoreBonus: 5,
  safetyShareGapReduction: 0.2,
  safetyStaffGapReduction: 2,
  researcherScorePerStaff: 0.05,
  researcherScoreCap: 0.15,
} as const;

export const FLYWHEEL = {
  /** optInRate = trustOffset + trust / trustDivisor */
  trustOffset: 0.1,
  trustDivisor: 250,
  /** flywheelBonus = min(cap, optInUsers / usersDivisor) */
  cap: 15,
  usersDivisor: 1_000,
  forcedMultiplier: 2,
  tutorialBonus: 5,
  forcedIncidentFactor: 1.5,
  forcedTrustPerDay: 0.5,
} as const;

export const CLOUD_RENTAL = {
  costPerComputeDay: 15,
  maxMultipleOfOwned: 2,
  inferenceLatencyPenalty: 0.1,
  /** Tutorial: inference utilization above 90% for 3 days. */
  tutorialUtilization: 0.9,
  tutorialDays: 3,
  rentStep: 1,
} as const;

export const RIVALS = {
  /** Base days between actions for an aggression of 1.0. */
  baseIntervalDays: 16,
  jitter: 0.5,
  /** Global cooldown: minimum days between any two rival actions. */
  globalCooldownDays: 7,
  minUsersForActions: 300,
  /** Activity multiplier by player stage (users thresholds). */
  activityFiveKUsers: 5_000,
  activityBelowFiveK: 0.25,
  activityFiveKToScale: 0.7,
  activityScaleUp: 1,
  scaleUpUsers: 8_000,
  releaseJumpMin: 10,
  releaseJumpMax: 25,
  passHypePenalty: 5,
  priceCut: {
    conversionLoss: 0.2,
    days: 14,
    matchPriceFactor: 0.8,
  },
  openDc: {
    playerGrowthPenalty: 0.3,
  },
  poach: {
    raisePct: 0.3,
    moraleEffectPenalty: 0.05,
    veteranTargetFactor: 0.5,
    poachableTargetFactor: 3,
  },
  openWeights: {
    hypePenalty: 10,
    freeGrowthPenalty: 0.1,
    days: 14,
    shipTrustGain: 10,
    shipHypeGain: 10,
    veteranHype: 10,
  },
  actionWeights: {
    release: 0.28,
    priceCut: 0.2,
    openDc: 0.14,
    poach: 0.22,
    openWeights: 0.16,
  },
  maxNews: 30,
  maxWaves: 8,
} as const;
