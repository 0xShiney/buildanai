import type {
  EndingId,
  KpiKind,
  StageId,
} from "../game/types";

/**
 * Milestone 4 balance: Business/Enterprise, world events, funding rounds and
 * KPIs, board trust and the coup, nuclear PPA, stages, IPO, and endings.
 * All numbers live here.
 */

export const BUSINESS = {
  defaultPrice: 25,
  minPrice: 5,
  maxPrice: 200,
  /** Compute weight per seat, relative to one Free user. */
  computeWeight: 4,
  /** Seat growth = baseSeatsPerDay × sales staff × trust / trustDivisor. */
  baseSeatsPerDay: 2,
  trustDivisor: 50,
  monthlyChurn: 0.01,
  unlockSales: 1,
  /** Seats stop growing at this many. */
  maxSeats: 100_000,
} as const;

export const ENTERPRISE = {
  minTrust: 70,
  voidTrust: 65,
  /** Under this trust, contracts can churn daily at the low-trust chance. */
  lowTrustTrust: 70,
  lowTrustVoidChancePerDay: 0.01,
  minSales: 2,
  minUsers: 1_000,
  minValue: 50_000,
  maxValue: 500_000,
  /** value = min + range × (scoreWeight×scoreNorm + hypeWeight×hypeNorm + trustWeight×trustNorm) */
  scoreWeight: 0.45,
  hypeWeight: 0.25,
  trustWeight: 0.3,
  scoreDivisor: 100,
  hypeDivisor: 100,
  /** Counter-ask markup on the offered value. */
  counterPct: 0.25,
  /** 30% walk-away when the player counters. */
  walkAwayChance: 0.3,
  privateValueBonus: 0.4,
  /** Dedicated compute per private-deploy contract, in compute-days. */
  privateCompute: 2,
  contractDays: 90,
  renewFactor: 0.8,
  maxActive: 6,
  checkEveryDays: 7,
  /** Days between prospects while the player qualifies. */
  prospectGapDays: 21,
  clients: [
    "Bank Nusantara",
    "Garuda Logistics",
    "Meridian Health",
    "Atlas Manufacturing",
    "Sinar Insurance",
    "Pacific Retail",
    "Orbit Telecom",
    "Borneo Energy",
  ] as const,
} as const;

export type WorldEventTypeId =
  | "chipShortage"
  | "exportControls"
  | "heatWave"
  | "dataLawsuit"
  | "gridOutage";

export const WORLD = {
  firstDay: 18,
  minIntervalDays: 20,
  maxIntervalDays: 45,
  maxNews: 40,
  maxHeatWaves: 4,
  chipShortage: { priceMult: 1.5, minDays: 30, maxDays: 60 },
  exportControls: { days: 60, regionCount: 2 },
  heatWave: { bonusC: 10, minDays: 7, maxDays: 14, regionCount: 2 },
  dataLawsuit: {
    fineMin: 10_000,
    fineMax: 50_000,
    trustLoss: 15,
    fightWinChance: 0.5,
    fightWinTrust: 5,
  },
  gridOutage: { minDays: 1, maxDays: 3, apiChurn: 0.2 },
  /** Event weights by stage. Ineligible events are skipped and renormalized. */
  weights: {
    garage: { chipShortage: 0.34, exportControls: 0, heatWave: 0.26, dataLawsuit: 0, gridOutage: 0.4 },
    startup: { chipShortage: 0.26, exportControls: 0.14, heatWave: 0.24, dataLawsuit: 0.14, gridOutage: 0.22 },
    scaleUp: { chipShortage: 0.22, exportControls: 0.2, heatWave: 0.2, dataLawsuit: 0.18, gridOutage: 0.2 },
    frontier: { chipShortage: 0.18, exportControls: 0.22, heatWave: 0.18, dataLawsuit: 0.22, gridOutage: 0.2 },
    ipo: { chipShortage: 0.18, exportControls: 0.22, heatWave: 0.18, dataLawsuit: 0.22, gridOutage: 0.2 },
  } satisfies Record<StageId, Record<WorldEventTypeId, number>>,
} as const;

export type FundingRoundId = "preseed" | "seed" | "a" | "b";

export interface FundingRoundDef {
  id: FundingRoundId;
  cash: number;
  equity: number;
  kpi: {
    kind: KpiKind;
    /** Minimum target. */
    min: number;
    /** Target = max(min, current × mult), or current + delta for score. */
    mult?: number;
    delta?: number;
  };
  deadlineMin: number;
  deadlineMax: number;
  /** The offer arrives when any of these milestones is met. */
  arrival: { users?: number; revenue?: number; valuation?: number; day?: number };
  pitch: { investor: "funding.investor.preseed" | "funding.investor.seed" | "funding.investor.a" | "funding.investor.b" };
}

export const FUNDING_ROUNDS: readonly FundingRoundDef[] = [
  {
    id: "preseed",
    cash: 50_000,
    equity: 0.1,
    kpi: { kind: "users", min: 1_000, mult: 3 },
    deadlineMin: 60,
    deadlineMax: 90,
    arrival: { users: 300, day: 20 },
    pitch: { investor: "funding.investor.preseed" },
  },
  {
    id: "seed",
    cash: 250_000,
    equity: 0.15,
    kpi: { kind: "revenue", min: 400, mult: 3 },
    deadlineMin: 75,
    deadlineMax: 105,
    arrival: { users: 8_000, revenue: 1_500 },
    pitch: { investor: "funding.investor.seed" },
  },
  {
    id: "a",
    cash: 1_000_000,
    equity: 0.18,
    kpi: { kind: "users", min: 20_000, mult: 2.5 },
    deadlineMin: 90,
    deadlineMax: 120,
    arrival: { users: 20_000, valuation: 2_000_000 },
    pitch: { investor: "funding.investor.a" },
  },
  {
    id: "b",
    cash: 5_000_000,
    equity: 0.12,
    kpi: { kind: "score", min: 70, delta: 10 },
    deadlineMin: 90,
    deadlineMax: 120,
    arrival: { users: 40_000, valuation: 8_000_000 },
    pitch: { investor: "funding.investor.b" },
  },
];

export const FUNDING = {
  offerExpiryDays: 10,
  offerCooldownDays: 10,
  pitchCashMult: 0.8,
  pitchEquityMult: 1.25,
  maxEquityAsk: 0.5,
  hitBoardTrust: 15,
  missBoardTrust: 20,
  hitCashMult: 1.25,
  hitCashMultCap: 1.5,
  missCashMult: 0.6,
  missEquityMult: 1.5,
  negotiateCashMult: 1.1,
  negotiateEquityAdd: 0.02,
  negotiateWalkAwayChance: 0.3,
  valuation: {
    perUser: 20,
    revenueMultiple: 600,
    scoreSqPerPoint: 4_000,
    hypeValue: 20_000,
  },
  ipo: {
    minValuation: 50_000_000,
    minRevenue: 25_000,
    minTrust: 60,
    raiseMultiple: 0.25,
    moodSwing: 0.3,
    moodPeriodDays: 120,
    postIpoEquity: 0.6,
    boardTrustGain: 20,
  },
} as const;

export const BOARD = {
  start: 50,
  min: 0,
  max: 100,
  coupThreshold: 30,
  coupMinStageIndex: 2,
  coupMinDay: 90,
  stepAsideDays: 30,
  stepAsideTrust: 45,
  promiseDays: 60,
  promiseTrust: 60,
  promiseMissPenalty: 10,
  fightTrust: 55,
  fightBase: 0.5,
  fightWeight: 0.15,
  fightMin: 0.2,
  fightMax: 0.8,
  disappointmentPenalty: 10,
  /** Acquisition offers while struggling. */
  acquisition: {
    runwayDays: 15,
    cooldownDays: 30,
    valuationFactor: 0.6,
    forcedValuationFactor: 0.4,
    minAmount: 50_000,
  },
} as const;

export const STAGE_SCORE = {
  usersDivisor: 500,
  revenueDivisor: 100,
  valuationDivisor: 500_000,
} as const;

export interface StageDef {
  id: StageId;
  /** Minimum stage score to reach this stage. IPO is manual. */
  minScore: number;
  /** Rival action frequency multiplier at this stage. */
  rivalActivity: number;
}

export const STAGES: readonly StageDef[] = [
  { id: "garage", minScore: 0, rivalActivity: 0.25 },
  { id: "startup", minScore: 3, rivalActivity: 0.5 },
  { id: "scaleUp", minScore: 20, rivalActivity: 0.8 },
  { id: "frontier", minScore: 100, rivalActivity: 1.0 },
  { id: "ipo", minScore: Number.POSITIVE_INFINITY, rivalActivity: 1.2 },
];

export const STAGE_IDS: readonly StageId[] = STAGES.map((stage) => stage.id);

export const PPA = {
  cost: 2_000_000,
  buildDays: 90,
  tariffFactor: 0.3,
  unlockStage: "frontier" as StageId,
  /** T5 custom chips need cheap PPA power. */
  t5Unlock: "active" as const,
} as const;

export const ENDINGS = {
  smartestRank: 1,
  trustedTrust: 85,
  trustedContracts: 3,
  profitableMargin: 0.45,
  profitableRevenue: 25_000,
  /** At IPO, margin = totalMargin / totalRevenue. */
  ids: ["safe", "smartest", "profitable", "trusted"] as readonly EndingId[],
} as const;
