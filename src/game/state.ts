import { BALANCE } from "../data/balance";
import { getCity } from "../data/cities";
import { COMPETITORS } from "../data/competitors";
import { BOARD, ENTERPRISE, WORLD } from "../data/m4";
import { PLAN_ECONOMY, getPlan } from "../data/plans";
import { STAFF_ECONOMY } from "../data/staff";
import { getCompanyDomain } from "../lib/domain";
import { scheduleInitialRivalActions } from "./rivals";
import { createRegions } from "./regions";
import { normalizeSeed } from "./rng";
import { generateInitialCandidates } from "./staff";
import { syncTutorial } from "./tutorial";
import type { GameState, GameStats, NewGameInput, WorldState } from "./types";

export const GAME_STATE_VERSION = 5;

export function createDefaultResearch(): GameState["research"] {
  return { rp: 0, unlocked: ["p0"], universityDays: 0, totalRpEarned: 0 };
}

export function cloneState<T>(value: T): T {
  return structuredClone(value);
}

export function createDefaultPlans() {
  const plus = getPlan("plus");
  const pro = getPlan("pro");
  const free = getPlan("free");
  const business = getPlan("business");
  return {
    freeLimit: free.defaultLimit,
    plusPrice: plus.defaultPrice,
    plusLimit: plus.defaultLimit,
    proPrice: pro.defaultPrice,
    proLimit: pro.defaultLimit,
    proFlagship: true,
    apiInputPrice: PLAN_ECONOMY.api.defaultInputPrice,
    apiOutputPrice: PLAN_ECONOMY.api.defaultOutputPrice,
    plusUsers: 0,
    proUsers: 0,
    apiCustomers: 0,
    apiOverloadStreak: 0,
    priceDropReadyDay: 0,
    businessPrice: business.defaultPrice,
    businessSeats: 0,
  };
}

export function createDefaultWorld(): WorldState {
  return {
    chipShortageDays: 0,
    exportControlsDays: 0,
    exportRegions: [],
    heatWaves: [],
    outages: [],
    freeGrowthHaltDays: 0,
    pendingEvent: null,
  };
}

export function createDefaultStats(): GameStats {
  return {
    installs: 0,
    runsStarted: 0,
    totalTrained: 0,
    bestScore: 0,
    fundingRaised: 0,
    daysOverloaded: 0,
    releases: 0,
    distillations: 0,
    peakUsers: 0,
    apiUnlocked: false,
    disappointments: 0,
    incidents: 0,
    postmortems: 0,
    deniedIncidents: 0,
    incidentLeaks: 0,
    staffHired: 0,
    poachAttempts: 0,
    poachesMatched: 0,
    staffPoached: 0,
    redTeamEvals: 0,
    rivalActions: 0,
    rivalPassedPlayer: false,
    priceWarsMatched: 0,
    openWeightsShipped: 0,
    cloudDays: 0,
    dataCentersBuilt: 0,
    kpisHit: 0,
    kpisMissed: 0,
    pitches: 0,
    enterpriseSigned: 0,
    enterpriseRenewed: 0,
    enterpriseEnded: 0,
    worldEvents: 0,
    ppaBuilt: 0,
    ipoRaised: 0,
    coups: 0,
    acquisitionsOffered: 0,
    lifetimeRevenue: 0,
  };
}

export function createNewGameState(input: NewGameInput): GameState {
  const city = getCity(input.cityId);
  const inventory = [...BALANCE.inventoryAtStart];

  const state: GameState = {
    version: GAME_STATE_VERSION,
    seed: normalizeSeed(input.seed),
    rngCounter: 0,
    day: 0,
    cash: BALANCE.startingCash,
    company: {
      name: input.name.trim(),
      logo: { ...input.logo },
      cityId: city.id,
      domain: getCompanyDomain(input.name.trim()),
    },
    rack: {
      gpus: [],
      inventory,
      powerCapacityKW: BALANCE.power.baseCapacityKW,
      cooling: "fan",
      breakerOn: true,
      breakerTripped: false,
      rackShutdown: false,
      mode: "auto",
    },
    ownedDatasets: [],
    activeRun: null,
    lastRun: null,
    models: [],
    users: 0,
    overloadStreak: 0,
    migrationDipDays: 0,
    fundingOffers: [],
    events: [
      { id: 1, day: 1, type: "funding_check" },
      { id: 2, day: 1, type: "goal_check" },
      {
        id: 3,
        day: BALANCE.leaderboard.firstCompetitorReleaseDay,
        type: "competitor_release",
      },
      {
        id: 4,
        day: BALANCE.leaderboard.driftEveryDays,
        type: "competitor_drift",
      },
      { id: 5, day: 1, type: "incident_check" },
      { id: 6, day: STAFF_ECONOMY.refreshEveryDays, type: "staff_refresh" },
      { id: 7, day: WORLD.firstDay, type: "world_event" },
      { id: 8, day: ENTERPRISE.checkEveryDays, type: "enterprise_check" },
      { id: 9, day: 2, type: "board_check" },
      { id: 10, day: 1, type: "inbox_check" },
      { id: 11, day: 10, type: "opportunity_check" },
    ],
    nextEventId: 12,
    nextId: 1,
    tutorial: {
      active: null,
      completed: [],
      disabled: false,
    },
    goal: {
      reached: false,
      summarySeen: false,
    },
    negativeDays: 0,
    bridgeUsed: false,
    gameOver: false,
    notices: [],
    nextNoticeId: 1,
    stats: createDefaultStats(),
    hype: BALANCE.hype.start,
    trust: BALANCE.hype.trustStart,
    trainingShare: BALANCE.split.defaultTrainingShare,
    announcement: null,
    disappointment: { daysLeft: 0, churn: 0 },
    plans: createDefaultPlans(),
    freeServingModelId: null,
    plansUnlocked: false,
    leaderboardUnlocked: false,
    competitors: COMPETITORS.map((competitor) => ({
      id: competitor.id,
      score: competitor.baseScore,
    })),
    staff: [],
    candidates: [],
    cloudCompute: 0,
    forcedCollection: false,
    pendingIncident: null,
    pendingPoach: null,
    priceWars: [],
    openWeightsWaves: [],
    rivalDcs: [],
    news: [],
    nextNewsId: 1,
    regions: createRegions(city.id),
    rackUtilStreak: 0,
    regionRedStreak: 0,
    equity: 1,
    boardTrust: BOARD.start,
    roundIndex: 0,
    pendingTerms: { cashMult: 1, equityMult: 1 },
    enterpriseContracts: [],
    pendingProspect: null,
    lastProspectDay: -ENTERPRISE.prospectGapDays,
    world: createDefaultWorld(),
    ppaStatus: "none",
    ppaReadyDay: null,
    stage: "garage",
    pendingCoup: null,
    coupUsed: false,
    autopilotDays: 0,
    coupPromise: null,
    pendingAcquisition: null,
    lastAcquisitionDay: -BOARD.acquisition.cooldownDays,
    ending: null,
    endingSeen: false,
    mode: "normal",
    inbox: [],
    nextInboxId: 1,
    research: createDefaultResearch(),
    opportunity: { active: null, lastDay: -15 },
    lastDemoDay: -14,
    lastRivalActionDay: -7,
  };

  generateInitialCandidates(state);
  scheduleInitialRivalActions(state);
  syncTutorial(state);
  return state;
}
