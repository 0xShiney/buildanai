import { BALANCE } from "../data/balance";
import { COMPETITORS, getCompetitor } from "../data/competitors";
import { BOARD, ENTERPRISE, FUNDING, FUNDING_ROUNDS, WORLD } from "../data/m4";
import { RIVALS } from "../data/m3";
import { INBOX } from "../data/m5";
import { getModelTier, MODEL_IDS } from "../data/models";
import { PLAN_ECONOMY, getPlan } from "../data/plans";
import {
  getTierResearchNode,
  RESEARCH,
  RESEARCH_NODES,
  type ResearchNodeId,
} from "../data/research";
import { STAFF_ECONOMY } from "../data/staff";
import { TUTORIAL_STEPS } from "../data/tutorial";
import { getCompanyDomain } from "../lib/domain";
import { pushAcquisitionThread } from "./board";
import { pushProspectThread } from "./enterprise";
import { ensureFundingThread } from "./funding";
import { createCompetitorScores } from "./leaderboard";
import { createRegions } from "./regions";
import { nextRivalDelay, pushPoachThread } from "./rivals";
import { EPSILON } from "./rng";
import { generateInitialCandidates } from "./staff";
import { getStageScore } from "./stages";
import { STAGES } from "../data/m4";
import { pushWorldEventThread } from "./world";
import {
  createDefaultPlans,
  createDefaultStats,
  createDefaultWorld,
  GAME_STATE_VERSION,
} from "./state";
import type {
  GameEvent,
  GameEventInput,
  GameState,
  ModelRecord,
  TrainingRun,
} from "./types";

function addEvent(state: GameState, event: GameEventInput): void {
  const full = { ...event, id: state.nextEventId } as GameEvent;
  state.nextEventId += 1;
  state.events.push(full);
}

function addEventIfMissing(
  state: GameState,
  type: GameEvent["type"],
  event: GameEventInput,
): void {
  if (!state.events.some((item) => item.type === type)) addEvent(state, event);
}

/**
 * Bring an older save up to the current state version (pure).
 * - M1 saves get M2 defaults (plans, hype, split, rivals) first.
 * - M2 saves keep their M2 fields and get M3 defaults: empty staff roster,
 *   initial candidates, trust (kept when already moved), initialized regions,
 *   empty cloud/incident/rival state, and the new event-queue jobs.
 * - M3 saves get M4 defaults: funding offers move to the round list, equity
 *   starts at 100%, board trust at 50, and the stage is computed.
 */
export function migrateGameState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== "object") return null;
  const input = raw as { version?: number };
  if (input.version === GAME_STATE_VERSION) return raw as GameState;
  if (
    input.version !== 1 &&
    input.version !== 2 &&
    input.version !== 3 &&
    input.version !== 4
  ) {
    return null;
  }

  const wasV1 = input.version === 1;
  const s = structuredClone(raw) as unknown as GameState;

  // --- M2 fields -----------------------------------------------------------
  if (typeof s.hype !== "number") s.hype = 0;
  if (typeof s.trust !== "number") s.trust = BALANCE.hype.trustStart;
  if (typeof s.trainingShare !== "number") {
    s.trainingShare = BALANCE.split.defaultTrainingShare;
  }
  if (s.announcement === undefined) s.announcement = null;
  if (!s.disappointment) s.disappointment = { daysLeft: 0, churn: 0 };

  if (wasV1 || !s.plans) {
    const defaults = createDefaultPlans();
    s.plans = {
      ...defaults,
      freeLimit: getPlan("free").defaultLimit,
      plusPrice: getPlan("plus").defaultPrice,
      proPrice: getPlan("pro").defaultPrice,
      apiInputPrice: PLAN_ECONOMY.api.defaultInputPrice,
      apiOutputPrice: PLAN_ECONOMY.api.defaultOutputPrice,
    };
  }
  if (typeof s.plans.businessPrice !== "number") {
    s.plans.businessPrice = getPlan("business").defaultPrice;
  }
  if (typeof s.plans.businessSeats !== "number") s.plans.businessSeats = 0;
  if (s.freeServingModelId === undefined) s.freeServingModelId = null;
  if (typeof s.plansUnlocked !== "boolean") {
    s.plansUnlocked = s.users + EPSILON >= PLAN_ECONOMY.plusUnlockUsers;
  }
  if (typeof s.leaderboardUnlocked !== "boolean") {
    s.leaderboardUnlocked = false;
  }
  if (!Array.isArray(s.competitors)) s.competitors = createCompetitorScores();

  const models = Array.isArray(s.models) ? s.models : [];
  s.models = models.map((model) => {
    const record = model as ModelRecord;
    return {
      ...record,
      deprecated: record.deprecated ?? false,
      gap: record.gap ?? 0,
      trueCapability: record.trueCapability ?? record.score,
      safetyShare: record.safetyShare ?? 0,
      gapBase: record.gapBase ?? 0,
      redTeamDone: record.redTeamDone ?? false,
      trueCapabilityRevealed:
        record.trueCapabilityRevealed ?? record.status !== "trained",
      servedFree:
        record.servedFree ??
        (record.status === "live" ||
          record.status === "retired" ||
          record.status === "mini"),
    };
  });

  for (const run of [s.activeRun as TrainingRun | null, s.lastRun as TrainingRun | null]) {
    if (!run) continue;
    if (!run.kind) run.kind = "train";
    if (!Array.isArray(run.decisionKinds)) run.decisionKinds = [];
    if (!Array.isArray(run.decisionThresholds)) run.decisionThresholds = [];
    if (typeof run.dataQualityBonus !== "number") run.dataQualityBonus = 0;
    if (typeof run.flywheelBonus !== "number") run.flywheelBonus = 0;
  }

  const stats = { ...createDefaultStats(), ...(s.stats ?? {}) } as GameState["stats"];
  stats.releases =
    typeof s.stats?.releases === "number"
      ? s.stats.releases
      : s.models.filter(
          (model) => model.status === "live" || model.status === "retired",
        ).length;
  stats.distillations =
    typeof s.stats?.distillations === "number" ? s.stats.distillations : 0;
  stats.peakUsers =
    typeof s.stats?.peakUsers === "number"
      ? s.stats.peakUsers
      : Math.floor(s.users);
  stats.apiUnlocked =
    typeof s.stats?.apiUnlocked === "boolean" ? s.stats.apiUnlocked : false;
  stats.disappointments =
    typeof s.stats?.disappointments === "number" ? s.stats.disappointments : 0;
  s.stats = stats;

  if (s.tutorial?.completed) {
    s.tutorial.completed = s.tutorial.completed.filter((id) =>
      TUTORIAL_STEPS.some((step) => step.id === id),
    );
  } else {
    s.tutorial = { active: null, completed: [], disabled: false };
  }

  // --- M3 fields -----------------------------------------------------------
  s.version = GAME_STATE_VERSION;
  s.staff = Array.isArray(s.staff) ? s.staff : [];
  s.candidates = Array.isArray(s.candidates) ? s.candidates : [];
  if (typeof s.cloudCompute !== "number") s.cloudCompute = 0;
  if (typeof s.forcedCollection !== "boolean") s.forcedCollection = false;
  if (s.pendingIncident === undefined) s.pendingIncident = null;
  if (s.pendingPoach === undefined) s.pendingPoach = null;
  s.priceWars = Array.isArray(s.priceWars) ? s.priceWars : [];
  s.openWeightsWaves = Array.isArray(s.openWeightsWaves)
    ? s.openWeightsWaves
    : [];
  s.rivalDcs = Array.isArray(s.rivalDcs) ? s.rivalDcs : [];
  s.news = Array.isArray(s.news) ? s.news : [];
  if (typeof s.nextNewsId !== "number") {
    s.nextNewsId =
      s.news.reduce((max, item) => {
        const n = Number(String(item.id).replace(/\D/g, ""));
        return Number.isFinite(n) ? Math.max(max, n + 1) : max;
      }, 1) || 1;
  }
  if (!Array.isArray(s.regions) || s.regions.length === 0) {
    s.regions = createRegions(s.company.cityId);
  }
  if (typeof s.rackUtilStreak !== "number") s.rackUtilStreak = 0;
  if (typeof s.regionRedStreak !== "number") s.regionRedStreak = 0;

  // Events: keep M2 jobs, add missing M2/M3 queue jobs.
  s.events = Array.isArray(s.events) ? s.events : [];
  if (typeof s.nextEventId !== "number") {
    s.nextEventId =
      Math.max(0, ...s.events.map((event) => event.id)) + 1;
  }
  addEventIfMissing(s, "competitor_release", {
    type: "competitor_release",
    day: s.day + 1,
  });
  addEventIfMissing(s, "competitor_drift", {
    type: "competitor_drift",
    day: s.day + BALANCE.leaderboard.driftEveryDays,
  });
  addEventIfMissing(s, "staff_refresh", {
    type: "staff_refresh",
    day: s.day + STAFF_ECONOMY.refreshEveryDays,
  });
  addEventIfMissing(s, "incident_check", {
    type: "incident_check",
    day: s.day + 1,
  });
  addEventIfMissing(s, "world_event", {
    type: "world_event",
    day: s.day + WORLD.firstDay,
  });
  addEventIfMissing(s, "enterprise_check", {
    type: "enterprise_check",
    day: s.day + ENTERPRISE.checkEveryDays,
  });
  addEventIfMissing(s, "board_check", {
    type: "board_check",
    day: s.day + 1,
  });

  const existingRivalIds = new Set(
    s.events
      .filter((event): event is Extract<GameEvent, { type: "rival_action" }> =>
        event.type === "rival_action",
      )
      .map((event) => event.labId),
  );
  for (const lab of COMPETITORS) {
    if (existingRivalIds.has(lab.id)) continue;
    addEvent(s, {
      type: "rival_action",
      labId: lab.id,
      day: s.day + nextRivalDelay(s, lab.id),
    });
  }
  s.events.sort((a, b) => a.day - b.day || a.id - b.id);
  s.nextEventId = Math.max(
    s.nextEventId ?? 1,
    ...s.events.map((event) => event.id + 1),
    1,
  );

  if (s.candidates.length === 0) generateInitialCandidates(s);

  // --- M4 fields -----------------------------------------------------------
  s.equity = typeof s.equity === "number" ? s.equity : 1;
  if (typeof s.boardTrust !== "number") s.boardTrust = BOARD.start;
  // Old flat M1/M2/M3 offers are dropped; the round list starts fresh.
  s.fundingOffers = Array.isArray(s.fundingOffers)
    ? s.fundingOffers.filter((offer) =>
        FUNDING_ROUNDS.some((round) => round.id === offer.roundId),
      )
    : [];
  if (typeof s.roundIndex !== "number") {
    let index = 0;
    for (const round of FUNDING_ROUNDS) {
      const accepted = s.fundingOffers.some(
        (offer) => offer.roundId === round.id && offer.status === "accepted",
      );
      if (accepted) index += 1;
    }
    s.roundIndex = index;
  }
  if (!s.pendingTerms || typeof s.pendingTerms.cashMult !== "number") {
    s.pendingTerms = { cashMult: 1, equityMult: 1 };
  }
  s.enterpriseContracts = Array.isArray(s.enterpriseContracts)
    ? s.enterpriseContracts
    : [];
  if (s.pendingProspect === undefined) s.pendingProspect = null;
  if (typeof s.lastProspectDay !== "number") {
    s.lastProspectDay = s.day - ENTERPRISE.prospectGapDays;
  }
  const worldDefaults = createDefaultWorld();
  const oldWorld = (s.world ?? {}) as Partial<GameState["world"]>;
  s.world = {
    ...worldDefaults,
    ...oldWorld,
    exportRegions: Array.isArray(oldWorld.exportRegions)
      ? oldWorld.exportRegions
      : [],
    heatWaves: Array.isArray(oldWorld.heatWaves) ? oldWorld.heatWaves : [],
    outages: Array.isArray(oldWorld.outages) ? oldWorld.outages : [],
    pendingEvent: oldWorld.pendingEvent ?? null,
  };
  // Research must exist before the stage check reads metrics (M5).
  if (!s.research || !Array.isArray(s.research.unlocked)) {
    const unlocked = new Set<ResearchNodeId>(["p0"]);
    // Auto-unlock the parameter node for the best released tier, and its chain.
    let bestTierIndex = 0;
    for (const tierId of MODEL_IDS) {
      const index = MODEL_IDS.indexOf(tierId);
      if (index <= bestTierIndex) continue;
      if (s.models.some((model) => model.tierId === tierId && model.status !== "trained")) {
        bestTierIndex = index;
      }
    }
    const targetNode = getTierResearchNode(MODEL_IDS[bestTierIndex]) ?? "p0";
    for (const node of RESEARCH_NODES) {
      if (node.branch !== "parameters") continue;
      unlocked.add(node.id);
      if (node.id === targetNode) break;
    }
    // Retroactive RP: trained work / 5 + researchers × days.
    let rp = 0;
    for (const model of s.models) {
      rp += getModelTier(model.tierId).work / RESEARCH.rpPerWork;
    }
    const researchers = s.staff.filter((m) => m.role === "researcher").length;
    rp += researchers * s.day;
    const total = Math.floor(rp);
    s.research = {
      rp: total,
      unlocked: [...unlocked],
      universityDays: 0,
      totalRpEarned: total,
    };
  }
  if (!s.research.unlocked.includes("p0")) s.research.unlocked.unshift("p0");
  if (typeof s.research.universityDays !== "number") s.research.universityDays = 0;
  if (typeof s.research.totalRpEarned !== "number") {
    s.research.totalRpEarned = s.research.rp;
  }

  s.ppaStatus =
    s.ppaStatus === "building" || s.ppaStatus === "active"
      ? s.ppaStatus
      : "none";
  if (s.ppaReadyDay === undefined) s.ppaReadyDay = null;
  if (!STAGES.some((stage) => stage.id === s.stage)) s.stage = "garage";
  if (s.stage !== "ipo") {
    const score = getStageScore(s);
    for (const stage of STAGES) {
      if (stage.id === "ipo") continue;
      if (score + EPSILON >= stage.minScore) s.stage = stage.id;
    }
  }
  if (s.pendingCoup === undefined) s.pendingCoup = null;
  if (typeof s.stats.coups !== "number") s.stats.coups = 0;
  if (typeof s.coupUsed !== "boolean") s.coupUsed = s.stats.coups > 0;
  if (typeof s.autopilotDays !== "number") s.autopilotDays = 0;
  if (s.coupPromise === undefined) s.coupPromise = null;
  if (s.pendingAcquisition === undefined) s.pendingAcquisition = null;
  if (typeof s.lastAcquisitionDay !== "number") {
    s.lastAcquisitionDay = s.day - BOARD.acquisition.cooldownDays;
  }
  if (s.ending === undefined) s.ending = null;
  if (typeof s.endingSeen !== "boolean") s.endingSeen = false;
  if (s.mode !== "sandbox") s.mode = "normal";

  // --- M5 fields -----------------------------------------------------------
  if (!s.company.domain) s.company.domain = getCompanyDomain(s.company.name);
  if (!s.rack.mode) s.rack.mode = "auto";
  for (const region of s.regions ?? []) {
    if (region.dataCenter && !region.dataCenter.rack.mode) {
      region.dataCenter.rack.mode = "auto";
    }
  }
  s.inbox = Array.isArray(s.inbox) ? s.inbox : [];
  if (typeof s.nextInboxId !== "number") {
    s.nextInboxId =
      Math.max(
        0,
        ...s.inbox.map((thread) => Number(String(thread.id).replace(/\D/g, "")) || 0),
      ) + 1;
  }
  if (!s.opportunity || typeof s.opportunity !== "object") {
    s.opportunity = { active: null, lastDay: s.day - INBOX.opportunityGapDays };
  }
  if (typeof s.lastDemoDay !== "number") {
    s.lastDemoDay = s.day - INBOX.demoDayCooldownDays;
  }
  if (typeof s.lastRivalActionDay !== "number") {
    s.lastRivalActionDay = s.day - RIVALS.globalCooldownDays;
  }

  addEventIfMissing(s, "inbox_check", { type: "inbox_check", day: s.day + 1 });
  addEventIfMissing(s, "opportunity_check", {
    type: "opportunity_check",
    day: s.day + INBOX.actionableDeadlineDays,
  });

  // Pending M4 modals become actionable inbox threads.
  for (const offer of s.fundingOffers) {
    if (offer.status !== "pending" && offer.status !== "declined") continue;
    if (offer.expiresAt === undefined) {
      offer.expiresAt = s.day + FUNDING.offerExpiryDays;
    }
    ensureFundingThread(s, offer);
    const hasExpire = s.events.some(
      (event) => event.type === "funding_expire" && event.offerId === offer.id,
    );
    if (!hasExpire) {
      addEvent(s, { type: "funding_expire", day: offer.expiresAt, offerId: offer.id });
    }
  }
  if (s.pendingProspect) {
    if (s.pendingProspect.expiresAt === undefined) {
      s.pendingProspect.expiresAt = s.day + INBOX.actionableDeadlineDays;
    }
    pushProspectThread(s, s.pendingProspect);
  }
  if (s.pendingPoach) {
    if (s.pendingPoach.expiresAt === undefined) {
      s.pendingPoach.expiresAt = s.day + INBOX.actionableDeadlineDays;
    }
    const staff = s.staff.find((m) => m.id === s.pendingPoach?.staffId);
    const lab = getCompetitor(s.pendingPoach.labId)?.name ?? s.pendingPoach.labId;
    pushPoachThread(s, lab, staff?.role ?? "researcher", s.pendingPoach);
  }
  if (s.world.pendingEvent) {
    if (s.world.pendingEvent.expiresAt === undefined) {
      s.world.pendingEvent.expiresAt = s.day + INBOX.actionableDeadlineDays;
    }
    pushWorldEventThread(s, s.world.pendingEvent);
  }
  if (s.pendingAcquisition) {
    if (s.pendingAcquisition.expiresAt === undefined) {
      s.pendingAcquisition.expiresAt = s.day + INBOX.actionableDeadlineDays;
    }
    pushAcquisitionThread(s, s.pendingAcquisition);
  }

  s.events.sort((a, b) => a.day - b.day || a.id - b.id);
  s.nextEventId = Math.max(1, ...s.events.map((event) => event.id + 1));
  s.version = GAME_STATE_VERSION;

  return s;
}
