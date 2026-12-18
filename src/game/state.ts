import { BALANCE } from "../data/balance";
import { getCity } from "../data/cities";
import { COMPETITORS } from "../data/competitors";
import { PLAN_ECONOMY, getPlan } from "../data/plans";
import { normalizeSeed } from "./rng";
import { syncTutorial } from "./tutorial";
import type { GameState, NewGameInput } from "./types";

export const GAME_STATE_VERSION = 2;

export function cloneState<T>(value: T): T {
  return structuredClone(value);
}

export function createDefaultPlans() {
  const plus = getPlan("plus");
  const pro = getPlan("pro");
  const free = getPlan("free");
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
    },
    rack: {
      gpus: [],
      inventory,
      powerCapacityKW: BALANCE.power.baseCapacityKW,
      cooling: "fan",
      breakerOn: true,
      breakerTripped: false,
      rackShutdown: false,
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
    ],
    nextEventId: 5,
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
    stats: {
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
    },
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
  };

  syncTutorial(state);
  return state;
}
