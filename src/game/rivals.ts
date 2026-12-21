import { COMPETITORS, getCompetitor } from "../data/competitors";
import { RIVALS } from "../data/m3";
import { INBOX, INBOX_ADDRESS } from "../data/m5";
import { enqueueEvent, pushNewsItem, pushNotice } from "./events";
import {
  emailAddress,
  findOpenInboxThread,
  pushInboxThread,
  resolveInboxThread,
} from "./inbox";
import { addHype } from "./hype";
import { getHomeRegionId, hasDataCenter } from "./regions";
import { EPSILON, nextBetween, nextInt, nextRandom } from "./rng";
import { getPlayerScore } from "./serving";
import { getStageRivalActivity } from "./stages";
import { clampTrust } from "./trust";
import type {
  CompetitorScore,
  GameState,
  NewsItem,
  OpenWeightsWave,
  PaidPlanId,
  PriceWar,
  RivalActionType,
  StaffMember,
} from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Rival action frequency scales with the player's stage. */
export function getRivalActivityFactor(state: GameState): number {
  return getStageRivalActivity(state.stage);
}

/** Seeded delay until a lab's next action. */
export function nextRivalDelay(state: GameState, labId: string): number {
  const def = getCompetitor(labId);
  const aggression = def?.aggression ?? 1;
  const factor = getRivalActivityFactor(state);
  const jitter = nextBetween(state, 1 - RIVALS.jitter, 1 + RIVALS.jitter);
  return Math.max(
    2,
    Math.round((RIVALS.baseIntervalDays * jitter) / Math.max(0.1, aggression * factor)),
  );
}

export function scheduleRivalAction(
  state: GameState,
  labId: string,
  day: number,
): void {
  enqueueEvent(state, { type: "rival_action", labId, day });
}

/** Schedule the first action for every rival (new game and migration). */
export function scheduleInitialRivalActions(state: GameState): void {
  for (const lab of COMPETITORS) {
    scheduleRivalAction(state, lab.id, state.day + nextRivalDelay(state, lab.id));
  }
}

function pushNews(
  state: GameState,
  labId: string,
  type: RivalActionType,
  params: Record<string, string | number>,
  options: { refId?: string; regionId?: NewsItem["regionId"] } = {},
): NewsItem {
  return pushNewsItem(state, type, params, { ...options, labId });
}

function getCompetitorScore(state: GameState, labId: string): CompetitorScore | undefined {
  return state.competitors.find((competitor) => competitor.id === labId);
}

function doRelease(state: GameState, labId: string, labName: string): void {
  const competitor = getCompetitorScore(state, labId);
  if (!competitor) return;
  const oldScore = competitor.score;
  const jump = nextBetween(state, RIVALS.releaseJumpMin, RIVALS.releaseJumpMax);
  const newScore = round1(clamp(oldScore + jump, 0, 100));
  const playerBest = getPlayerScore(state);
  const passed =
    playerBest > EPSILON &&
    oldScore <= playerBest + EPSILON &&
    newScore > playerBest + EPSILON;
  competitor.score = newScore;
  if (passed) {
    addHype(state, -RIVALS.passHypePenalty);
    state.stats.rivalPassedPlayer = true;
    pushNotice(state, "bad", "rivals.passedYou", {
      lab: labName,
      score: newScore,
      hype: RIVALS.passHypePenalty,
    });
  } else {
    pushNotice(state, "info", "rivals.release", {
      lab: labName,
      score: newScore,
    });
  }
  pushNews(state, labId, "release", { score: newScore, passed: passed ? 1 : 0 });
}

function doPriceCut(state: GameState, labId: string, labName: string): void {
  const def = getCompetitor(labId);
  const segment: PaidPlanId = def?.focus ?? "plus";
  const war: PriceWar = {
    id: `war-${state.nextId}`,
    labId,
    segment,
    daysLeft: RIVALS.priceCut.days,
    cutPct: RIVALS.priceCut.conversionLoss,
    matched: false,
  };
  state.nextId += 1;
  state.priceWars.push(war);
  pushNotice(state, "warn", "rivals.priceCut", {
    lab: labName,
    segment,
    pct: Math.round(RIVALS.priceCut.conversionLoss * 100),
    days: RIVALS.priceCut.days,
  });
  pushNews(state, labId, "priceCut", { segment }, { refId: war.id });
}

function doOpenDc(state: GameState, labId: string, labName: string): boolean {
  const home = getHomeRegionId(state);
  const candidates = state.regions.filter(
    (region) =>
      region.id !== home &&
      region.dataCenter === null &&
      !state.rivalDcs.some((dc) => dc.regionId === region.id),
  );
  if (candidates.length === 0) return false;
  const region = candidates[nextInt(state, 0, candidates.length - 1)];
  state.rivalDcs.push({ labId, regionId: region.id, day: state.day });
  pushNotice(state, "warn", "rivals.openDc", { lab: labName, region: region.id });
  pushNews(state, labId, "openDc", {}, { regionId: region.id });
  return true;
}

function pickPoachTarget(state: GameState): StaffMember | undefined {
  if (state.staff.length === 0) return undefined;
  const poachable = state.staff.filter((member) =>
    member.traits.includes("poachable"),
  );
  const pool = poachable.length > 0 ? poachable : state.staff;
  const weights = pool.map((member) => {
    if (member.traits.includes("poachable")) return RIVALS.poach.poachableTargetFactor;
    if (member.traits.includes("openSourceVeteran")) {
      return RIVALS.poach.veteranTargetFactor;
    }
    return 1;
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = nextRandom(state) * total;
  for (let i = 0; i < pool.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** Add the inbox email for a poach attempt. Used on creation and migration. */
export function pushPoachThread(
  state: GameState,
  labName: string,
  role: string,
  poach: NonNullable<GameState["pendingPoach"]>,
): void {
  if (findOpenInboxThread(state, "poach", poach.id)) return;
  pushInboxThread(state, {
    kind: "poach",
    refId: poach.id,
    address: emailAddress(state, INBOX_ADDRESS.talent),
    fromKey: "inbox.sender.recruiter",
    subjectKey: "inbox.poach.subject",
    signatureKey: "inbox.signature.recruiter",
    bodyKey: "inbox.poach.body",
    params: {
      lab: labName,
      roleKey: `staff.role.${role}`,
      salary: `$${poach.offeredSalary.toLocaleString("en-US")}`,
    },
    deadlineDay: poach.expiresAt,
  });
}

function doPoach(state: GameState, labId: string, labName: string): boolean {
  if (state.pendingPoach) return false;
  const target = pickPoachTarget(state);
  if (!target) return false;
  const offeredSalary = Math.round(
    target.salary * (1 + RIVALS.poach.raisePct),
  );
  const poach = {
    id: `poach-${state.nextId}`,
    labId,
    staffId: target.id,
    offeredSalary,
    expiresAt: state.day + INBOX.actionableDeadlineDays,
  };
  state.nextId += 1;
  state.pendingPoach = poach;
  state.stats.poachAttempts += 1;
  pushPoachThread(state, labName, target.role, poach);
  pushNotice(state, "warn", "rivals.poach", {
    lab: labName,
    role: target.role,
    salary: offeredSalary,
  });
  pushNews(
    state,
    labId,
    "poach",
    { role: target.role, salary: offeredSalary },
    { refId: poach.id },
  );
  return true;
}

function doOpenWeights(state: GameState, labId: string, labName: string): void {
  const wave: OpenWeightsWave = {
    id: `ow-${state.nextId}`,
    labId,
    daysLeft: RIVALS.openWeights.days,
    growthPenalty: RIVALS.openWeights.freeGrowthPenalty,
  };
  state.nextId += 1;
  state.openWeightsWaves.push(wave);
  if (state.openWeightsWaves.length > RIVALS.maxWaves) {
    state.openWeightsWaves.splice(
      0,
      state.openWeightsWaves.length - RIVALS.maxWaves,
    );
  }
  addHype(state, -RIVALS.openWeights.hypePenalty);
  pushNotice(state, "warn", "rivals.openWeights", {
    lab: labName,
    pct: Math.round(RIVALS.openWeights.freeGrowthPenalty * 100),
    days: RIVALS.openWeights.days,
  });
  pushNews(state, labId, "openWeights", {}, { refId: wave.id });
}

/**
 * Run one rival action for `labId`. Mutates the draft state. Returns the map
 * of actions that actually happened so callers/tests can inspect them.
 */
export function processRivalAction(state: GameState, labId: string): RivalActionType | null {
  const def = getCompetitor(labId);
  if (!def) return null;
  if (state.pendingIncident || state.pendingPoach) return null;
  if (state.users < RIVALS.minUsersForActions) return null;

  const labName = def.name;
  const activeSegments = new Set(
    state.priceWars.filter((war) => war.daysLeft > 0).map((war) => war.segment),
  );
  const canPriceCut = !activeSegments.has(def.focus);
  const canOpenDc = state.regions.some(
    (region) =>
      region.id !== getHomeRegionId(state) &&
      !hasDataCenter(state, region.id) &&
      !state.rivalDcs.some((dc) => dc.regionId === region.id),
  );
  const canPoach = state.staff.length > 0;

  const entries: Array<[RivalActionType, number]> = [
    ["release", RIVALS.actionWeights.release],
    ["priceCut", canPriceCut ? RIVALS.actionWeights.priceCut : 0],
    ["openDc", canOpenDc ? RIVALS.actionWeights.openDc : 0],
    ["poach", canPoach ? RIVALS.actionWeights.poach : 0],
    ["openWeights", RIVALS.actionWeights.openWeights],
  ];
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = nextRandom(state) * total;
  let chosen: RivalActionType = "release";
  for (const [type, weight] of entries) {
    roll -= weight;
    if (roll < 0) {
      chosen = type;
      break;
    }
  }

  let done: RivalActionType | null = chosen;
  if (chosen === "release") doRelease(state, labId, labName);
  else if (chosen === "priceCut") doPriceCut(state, labId, labName);
  else if (chosen === "openDc") {
    if (!doOpenDc(state, labId, labName)) {
      doRelease(state, labId, labName);
      done = "release";
    }
  } else if (chosen === "poach") {
    if (!doPoach(state, labId, labName)) {
      doRelease(state, labId, labName);
      done = "release";
    }
  } else {
    doOpenWeights(state, labId, labName);
  }

  state.stats.rivalActions += 1;
  return done;
}

/** Match a price war: accept a 20% price cut for the war's duration. */
export function matchPriceWarDraft(state: GameState, warId: string): boolean {
  const war = state.priceWars.find((item) => item.id === warId && item.daysLeft > 0);
  if (!war || war.matched) return false;
  war.matched = true;
  state.stats.priceWarsMatched += 1;
  pushNotice(state, "info", "rivals.priceMatched", {
    pct: Math.round(war.cutPct * 100),
    days: war.daysLeft,
  });
  return true;
}

/** Resolve a poach offer. Returns false when no matching pending offer exists. */
export function resolvePoachDraft(state: GameState, matched: boolean): boolean {
  const pending = state.pendingPoach;
  if (!pending) return false;
  const index = state.staff.findIndex((member) => member.id === pending.staffId);
  const staff = index >= 0 ? state.staff[index] : undefined;
  state.pendingPoach = null;

  resolveInboxThread(state, "poach", pending.id);
  if (!staff) return true;
  if (matched) {
    staff.salary = pending.offeredSalary;
    staff.effectMultiplier =
      Math.round(staff.effectMultiplier * (1 - RIVALS.poach.moraleEffectPenalty) * 1000) /
      1000;
    state.stats.poachesMatched += 1;
    pushNotice(state, "warn", "staff.poachMatched", {
      role: staff.role,
      salary: staff.salary,
      pct: Math.round(RIVALS.poach.moraleEffectPenalty * 100),
    });
  } else {
    state.staff.splice(index, 1);
    state.stats.staffPoached += 1;
    pushNotice(state, "bad", "staff.poached", { role: staff.role });
  }
  return true;
}

/** Ship open weights: ends one wave, gains trust and hype. */
export function shipOpenWeightsDraft(state: GameState, waveId: string): boolean {
  const index = state.openWeightsWaves.findIndex(
    (wave) => wave.id === waveId && wave.daysLeft > 0,
  );
  if (index < 0) return false;
  state.openWeightsWaves.splice(index, 1);
  const veterans = state.staff.filter((member) =>
    member.traits.includes("openSourceVeteran"),
  ).length;
  const trustGain = RIVALS.openWeights.shipTrustGain;
  const hypeGain =
    RIVALS.openWeights.shipHypeGain + veterans * RIVALS.openWeights.veteranHype;
  state.trust = clampTrust(state.trust + trustGain);
  addHype(state, hypeGain);
  state.stats.openWeightsShipped += 1;
  pushNotice(state, "good", "rivals.weightsShipped", {
    trust: trustGain,
    hype: hypeGain,
  });
  return true;
}

export function getPriceWar(state: GameState, warId: string | undefined): PriceWar | undefined {
  if (!warId) return undefined;
  return state.priceWars.find((war) => war.id === warId);
}

export function getOpenWeightsWave(
  state: GameState,
  waveId: string | undefined,
): OpenWeightsWave | undefined {
  if (!waveId) return undefined;
  return state.openWeightsWaves.find((wave) => wave.id === waveId);
}
