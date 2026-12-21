import { BALANCE } from "../data/balance";
import type { ContinentId } from "../data/continents";
import { getDataset } from "../data/datasets";
import { getGpuTier, GPU_TIER_IDS } from "../data/gpus";
import { CLOUD_RENTAL, TRUST } from "../data/m3";
import { FUNDING, PPA } from "../data/m4";
import { INBOX } from "../data/m5";
import { getResearchNode, RESEARCH, type ResearchNodeId } from "../data/research";
import { getModelTier } from "../data/models";
import { getPlan } from "../data/plans";
import { STAFF_ECONOMY } from "../data/staff";
import { getCloudCap, getEffectiveCloudCompute } from "./cloud";
import {
  getRackMeta,
  getRackPowerMax,
  getRackSlots,
  getRackTemperatureC,
  getRackTotalKW,
} from "./infrastructure";
import { markThreadReadDraft, respondOpportunityDraft } from "./inbox";
import {
  canUnlockResearch,
  getDistillWorkFraction,
} from "./research";
import {
  getMetrics,
  isDatasetOwned,
  isModelUnlocked,
} from "./derived";
import {
  enqueueEvent,
  pushNewsItem,
  pushNotice,
  roundMoney,
} from "./events";
import { getFlywheelBonus } from "./flywheel";
import {
  addHype,
  getReleaseHypeBonus,
  triggerDisappointment,
} from "./hype";
import { getLeaderboard } from "./leaderboard";
import { isPpaAvailable } from "./ppa";
import {
  buildDataCenter,
  getDataCenterPurchaseCost,
  getRegion,
  isHomeRegion,
} from "./regions";
import {
  matchPriceWarDraft,
  resolvePoachDraft,
  shipOpenWeightsDraft,
} from "./rivals";
import {
  getIpoReadiness,
  getMarketMood,
  getValuation,
  evaluateEnding,
} from "./stages";
import { canBuyGpuTier, getGpuPrice } from "./world";
import { EPSILON, nextBetween, nextRandom } from "./rng";
import {
  getFreeServingModel,
  getLiveModel,
  isReleasedModel,
} from "./serving";
import { cloneState } from "./state";
import {
  getDataQualityBonus,
  getInfraCoolingC,
  getStaffHeatC,
} from "./staff";
import {
  clampTrust,
  type IncidentResponse,
} from "./trust";
import { completeTutorialStep, syncTutorial } from "./tutorial";
import { getScoreBasePart } from "./training";
import type {
  DatasetId,
  DcMode,
  DecisionChoice,
  GameState,
  GpuTierId,
  ModelId,
  TrainingRun,
} from "./types";

export { roundMoney } from "./events";

/**
 * Re-run power and heat checks after a load or cooling change.
 * The breaker trips when load exceeds capacity. A tripped breaker never resets
 * itself: the player must shed load or upgrade power, then flip it back on.
 * Rack shutdown clears only when a load or cooling change brings heat under 95.
 */
function afterHardwareChange(
  state: GameState,
  dcId: string,
  change: { loadChanged: boolean; coolingChanged: boolean },
): void {
  const meta = getRackMeta(state, dcId);
  if (!meta) return;
  const rack = meta.rack;
  const totalKW = getRackTotalKW(state, rack);

  if (totalKW > rack.powerCapacityKW + EPSILON && !rack.breakerTripped) {
    rack.breakerOn = false;
    rack.breakerTripped = true;
    pushNotice(state, "bad", "power.breakerTripped");
  } else if (rack.breakerTripped) {
    rack.breakerOn = false;
  }

  if (change.loadChanged || change.coolingChanged) {
    const tempC =
      getRackTemperatureC(state, rack, meta.city, meta.ambientBonusC) -
      (meta.isHome ? getInfraCoolingC(state) - getStaffHeatC(state) : 0);
    const shutdownNow = tempC >= BALANCE.heat.shutdownAtC - EPSILON;
    if (shutdownNow && !rack.rackShutdown) {
      pushNotice(state, "bad", "heat.shutdown");
    } else if (!shutdownNow && rack.rackShutdown) {
      pushNotice(state, "good", "heat.recovered");
    }
    rack.rackShutdown = shutdownNow;
  }

  // Rented cloud cannot exceed the current 2× owned cap. Drop any excess when
  // the player disables or removes owned GPUs.
  const cloudCap = getCloudCap(state);
  if (state.cloudCompute > cloudCap) state.cloudCompute = cloudCap;
}

function firstFreeSlot(
  gpus: GameState["rack"]["gpus"],
  slots: number,
): number {
  const used = new Set(gpus.map((gpu) => gpu.slot));
  for (let slot = 0; slot < slots; slot += 1) {
    if (!used.has(slot)) return slot;
  }
  return slots;
}

/* -------------------------------------------------------------------------- */
/* Hardware                                                                   */
/* -------------------------------------------------------------------------- */

export function buyGpu(
  state: GameState,
  tierId: GpuTierId,
  dcId = "hq",
): GameState {
  if (!GPU_TIER_IDS.includes(tierId)) return state;
  if (getGpuTier(tierId).id !== tierId) return state;
  // T5 needs Custom Silicon research; export controls block T4/T5.
  if (!canBuyGpuTier(state, tierId)) return state;
  const meta = getRackMeta(state, dcId);
  if (!meta) return state;
  const price = getGpuPrice(state, tierId);
  // Inventory is per data center and not capped. Only installed cards compete
  // for that rack's slots.
  if (state.cash + EPSILON < price) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - price);
  const target = getRackMeta(s, dcId);
  if (!target) return state;
  target.rack.inventory.push(tierId);
  return s;
}

export function installGpu(
  state: GameState,
  inventoryIndex = 0,
  dcId = "hq",
): GameState {
  const meta = getRackMeta(state, dcId);
  const tierId = meta?.rack.inventory[inventoryIndex];
  if (!meta || !tierId) return state;
  const slots = getRackSlots(state, dcId);
  if (meta.rack.gpus.length >= slots) return state;

  const s = cloneState(state);
  const target = getRackMeta(s, dcId);
  if (!target) return state;
  target.rack.inventory.splice(inventoryIndex, 1);
  target.rack.gpus.push({
    id: `gpu-${s.nextId}`,
    tier: tierId,
    enabled: true,
    slot: firstFreeSlot(target.rack.gpus, slots),
  });
  s.nextId += 1;
  target.rack.gpus.sort((a, b) => a.slot - b.slot);
  s.stats.installs += 1;

  afterHardwareChange(s, dcId, { loadChanged: true, coolingChanged: false });
  completeTutorialStep(s, "install");
  return s;
}

export function uninstallGpu(
  state: GameState,
  instanceId: string,
  dcId = "hq",
): GameState {
  const meta = getRackMeta(state, dcId);
  const index = meta?.rack.gpus.findIndex((gpu) => gpu.id === instanceId) ?? -1;
  if (!meta || index < 0) return state;

  const s = cloneState(state);
  const target = getRackMeta(s, dcId);
  if (!target) return state;
  const [removed] = target.rack.gpus.splice(index, 1);
  target.rack.inventory.push(removed.tier);
  afterHardwareChange(s, dcId, { loadChanged: true, coolingChanged: false });
  syncTutorial(s);
  return s;
}

export function toggleGpu(
  state: GameState,
  instanceId: string,
  dcId = "hq",
): GameState {
  const meta = getRackMeta(state, dcId);
  const index = meta?.rack.gpus.findIndex((gpu) => gpu.id === instanceId) ?? -1;
  if (!meta || index < 0) return state;

  const s = cloneState(state);
  const target = getRackMeta(s, dcId);
  if (!target) return state;
  target.rack.gpus[index].enabled = !target.rack.gpus[index].enabled;
  afterHardwareChange(s, dcId, { loadChanged: true, coolingChanged: false });
  syncTutorial(s);
  return s;
}

export function upgradePower(state: GameState, dcId = "hq"): GameState {
  const meta = getRackMeta(state, dcId);
  if (!meta) return state;
  const max = getRackPowerMax(state, dcId);
  if (meta.rack.powerCapacityKW >= max - EPSILON) return state;
  if (state.cash + EPSILON < BALANCE.power.upgradeCost) return state;

  const s = cloneState(state);
  const target = getRackMeta(s, dcId);
  if (!target) return state;
  s.cash = roundMoney(s.cash - BALANCE.power.upgradeCost);
  target.rack.powerCapacityKW = max;
  pushNotice(s, "good", "power.upgraded");
  syncTutorial(s);
  return s;
}

export function upgradeCooling(state: GameState, dcId = "hq"): GameState {
  const meta = getRackMeta(state, dcId);
  if (!meta || meta.rack.cooling === "crac") return state;
  if (state.cash + EPSILON < BALANCE.cooling.cracCost) return state;

  const s = cloneState(state);
  const target = getRackMeta(s, dcId);
  if (!target) return state;
  s.cash = roundMoney(s.cash - BALANCE.cooling.cracCost);
  target.rack.cooling = "crac";
  afterHardwareChange(s, dcId, { loadChanged: false, coolingChanged: true });
  pushNotice(s, "good", "cooling.cracInstalled");
  syncTutorial(s);
  return s;
}

/**
 * Flip a rack's breaker. Turning it on only works when load fits under
 * capacity and the rack is not shut down by heat. Turning it off always works.
 */
export function setBreaker(
  state: GameState,
  on: boolean,
  dcId = "hq",
): GameState {
  const meta = getRackMeta(state, dcId);
  if (!meta) return state;
  if (!on) {
    if (!meta.rack.breakerOn) return state;
    const s = cloneState(state);
    const target = getRackMeta(s, dcId);
    if (!target) return state;
    target.rack.breakerOn = false;
    pushNotice(s, "info", "power.switchedOff");
    syncTutorial(s);
    return s;
  }

  if (meta.rack.breakerOn && !meta.rack.breakerTripped) return state;
  const totalKW = getRackTotalKW(state, meta.rack);
  const tempC =
    getRackTemperatureC(state, meta.rack, meta.city, meta.ambientBonusC) -
    (meta.isHome ? getInfraCoolingC(state) - getStaffHeatC(state) : 0);
  const unsafe =
    totalKW > meta.rack.powerCapacityKW + EPSILON ||
    meta.rack.rackShutdown ||
    tempC >= BALANCE.heat.shutdownAtC - EPSILON;
  if (unsafe) return state;

  const s = cloneState(state);
  const target = getRackMeta(s, dcId);
  if (!target) return state;
  target.rack.breakerOn = true;
  target.rack.breakerTripped = false;
  pushNotice(s, "good", "power.breakerReset");
  syncTutorial(s);
  return s;
}

/** Switch one data center between Auto, Training, and Inference. */
export function setDcMode(
  state: GameState,
  dcId: string,
  mode: DcMode,
): GameState {
  if (mode !== "auto" && mode !== "training" && mode !== "inference") {
    return state;
  }
  const meta = getRackMeta(state, dcId);
  if (!meta || meta.rack.mode === mode) return state;
  const s = cloneState(state);
  const target = getRackMeta(s, dcId);
  if (!target) return state;
  target.rack.mode = mode;
  if (s.tutorial.active === "dcMode") completeTutorialStep(s, "dcMode");
  else syncTutorial(s);
  return s;
}

/* -------------------------------------------------------------------------- */
/* Data                                                                       */
/* -------------------------------------------------------------------------- */

export function acquireDataset(
  state: GameState,
  datasetId: DatasetId,
): GameState {
  const dataset = getDataset(datasetId);
  if (dataset.id !== datasetId) return state;
  if (isDatasetOwned(state, datasetId)) return state;
  if (state.cash + EPSILON < dataset.price) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - dataset.price);
  s.ownedDatasets.push(datasetId);
  completeTutorialStep(s, "data");
  return s;
}

/* -------------------------------------------------------------------------- */
/* Training                                                                   */
/* -------------------------------------------------------------------------- */

export function startTraining(
  state: GameState,
  modelId: ModelId,
  datasetId: DatasetId,
): GameState {
  if (state.gameOver || state.activeRun) return state;
  if (!isModelUnlocked(state, modelId)) return state;
  if (!isDatasetOwned(state, datasetId)) return state;
  const tier = getModelTier(modelId);
  if (tier.id !== modelId) return state;
  const dataset = getDataset(datasetId);
  if (dataset.id !== datasetId) return state;

  const s = cloneState(state);
  const runId = `run-${s.nextId}`;
  s.nextId += 1;

  const t1 = nextBetween(
    s,
    BALANCE.training.firstThresholdMin,
    BALANCE.training.firstThresholdMax,
  );
  const t2 = nextBetween(
    s,
    BALANCE.training.secondThresholdMin,
    BALANCE.training.secondThresholdMax,
  );

  s.activeRun = {
    id: runId,
    kind: "train",
    modelId,
    datasetId,
    workTotal: tier.work,
    workDone: 0,
    scoreModifier: 0,
    decisionKinds: ["lossSpike", "dirtyData"],
    decisionThresholds: [t1, t2],
    decisionsTriggered: 0,
    pendingDecision: null,
    startedDay: s.day,
    dataQualityBonus: getDataQualityBonus(s),
    flywheelBonus: getFlywheelBonus(s),
  };
  s.stats.runsStarted += 1;

  const metrics = getMetrics(s);
  const speed = metrics.trainingSpeed;
  for (let index = 0; index < 2; index += 1) {
    const thresholdWork = s.activeRun.decisionThresholds[index] * tier.work;
    const eta =
      speed > EPSILON ? Math.max(1, Math.ceil(thresholdWork / speed - EPSILON)) : 1;
    enqueueEvent(s, {
      type: "training_decision",
      day: s.day + eta,
      runId,
      index,
    });
  }

  completeTutorialStep(s, "train");
  return s;
}

export function resolveDecision(
  state: GameState,
  choice: DecisionChoice,
): GameState {
  const run = state.activeRun;
  const pending = run?.pendingDecision;
  if (!run || !pending) return state;

  const valid =
    (pending.kind === "lossSpike" &&
      (choice === "rollback" || choice === "continue")) ||
    (pending.kind === "dirtyData" &&
      (choice === "clean" || choice === "ignore"));
  if (!valid) return state;

  const s = cloneState(state);
  const active = s.activeRun;
  if (!active) return state;

  if (choice === "rollback") {
    active.workTotal = Math.ceil(
      active.workTotal * BALANCE.training.rollbackWorkFactor - EPSILON,
    );
    pushNotice(s, "info", "decision.rollback", {
      percent: BALANCE.training.rollbackWorkPercent,
    });
  } else if (choice === "continue") {
    // 50% chance of a score hit. random < 0.5 means the spike got worse.
    const hit = nextRandom(s) < BALANCE.training.continueSpikeChance;
    if (hit) {
      active.scoreModifier -= BALANCE.training.continueSpikePenalty;
      pushNotice(s, "bad", "decision.continueHit", {
        penalty: BALANCE.training.continueSpikePenalty,
      });
    } else {
      pushNotice(s, "good", "decision.continueSafe");
    }
  } else if (choice === "clean") {
    active.workTotal = Math.ceil(
      active.workTotal * BALANCE.training.cleanWorkFactor - EPSILON,
    );
    active.scoreModifier += BALANCE.training.cleanBonus;
    pushNotice(s, "good", "decision.clean", {
      percent: BALANCE.training.cleanWorkPercent,
      bonus: BALANCE.training.cleanBonus,
    });
  } else if (choice === "ignore") {
    active.scoreModifier -= BALANCE.training.ignorePenalty;
    pushNotice(s, "warn", "decision.ignore", {
      penalty: BALANCE.training.ignorePenalty,
    });
  }

  active.pendingDecision = null;
  syncTutorial(s);
  return s;
}

export function markModelRevealed(state: GameState, modelId: string): GameState {
  const model = state.models.find((m) => m.id === modelId);
  if (!model || model.revealed) return state;

  const s = cloneState(state);
  const target = s.models.find((m) => m.id === modelId);
  if (!target) return state;
  target.revealed = true;
  syncTutorial(s);
  return s;
}

/* -------------------------------------------------------------------------- */
/* Release, distill, deprecate                                                */
/* -------------------------------------------------------------------------- */

export function releaseModel(state: GameState, modelId: string): GameState {
  const target = state.models.find((model) => model.id === modelId);
  if (!target || target.status !== "trained") return state;

  const s = cloneState(state);
  const previousLive = s.models.find((model) => model.status === "live");
  if (previousLive) previousLive.status = "retired";

  const next = s.models.find((model) => model.id === modelId);
  if (!next) return state;
  next.status = "live";
  s.freeServingModelId = null;
  next.servedFree = true;
  s.stats.releases += 1;

  if (previousLive) {
    s.migrationDipDays = BALANCE.users.migrationDipDays;
    pushNotice(s, "info", "release.migrate");
  } else {
    s.migrationDipDays = 0;
    pushNotice(s, "good", "release.first");
  }

  // Hype from the release: score vs the pre-run projection.
  const base = getScoreBasePart(next.tierId, next.datasetId);
  addHype(s, getReleaseHypeBonus(next.score, base));

  // On-time announcement bonus.
  if (
    s.announcement &&
    s.announcement.modelId === next.tierId &&
    s.day <= s.announcement.promisedDay
  ) {
    s.announcement = null;
    addHype(s, BALANCE.hype.announce.onTimeHype);
    pushNotice(s, "good", "hype.onTime", {
      hype: BALANCE.hype.announce.onTimeHype,
    });
  }

  // Top-3 leaderboard bonus.
  if (s.leaderboardUnlocked) {
    const leaderboard = getLeaderboard(s, next.score);
    if (leaderboard.playerRank <= 3) {
      addHype(s, BALANCE.hype.topThreeHype);
      s.research.rp += RESEARCH.rpTopThree;
      s.research.totalRpEarned += RESEARCH.rpTopThree;
      pushNotice(s, "good", "hype.topThree", {
        hype: BALANCE.hype.topThreeHype,
      });
    }
  }

  completeTutorialStep(s, "release");
  return s;
}

/**
 * Start a distillation run: 10% of the source model's training work through the
 * same queue. It needs no dataset purchase and no decisions.
 */
export function distillModel(state: GameState, sourceId: string): GameState {
  if (state.gameOver || state.activeRun) return state;
  const source = state.models.find((model) => model.id === sourceId);
  if (!source) return state;
  if (source.status !== "live" && source.status !== "retired") return state;
  if (source.deprecated) return state;
  if (
    state.models.some((model) => model.distilledFrom === source.id)
  ) {
    return state;
  }

  const s = cloneState(state);
  const tier = getModelTier(source.tierId);
  const workTotal = Math.max(
    1,
    Math.ceil(tier.work * getDistillWorkFraction(state) - EPSILON),
  );
  const run: TrainingRun = {
    id: `run-${s.nextId}`,
    kind: "distill",
    modelId: source.tierId,
    datasetId: source.datasetId,
    workTotal,
    workDone: 0,
    scoreModifier: 0,
    decisionKinds: [],
    decisionThresholds: [],
    decisionsTriggered: 0,
    pendingDecision: null,
    startedDay: s.day,
    distillFrom: source.id,
  };
  s.nextId += 1;
  s.activeRun = run;
  pushNotice(s, "info", "distill.started");
  syncTutorial(s);
  return s;
}

/** Pick which model serves Free. Null returns to auto: mini first, else flagship. */
export function setFreeServingModel(
  state: GameState,
  modelId: string | null,
): GameState {
  if (modelId !== null) {
    const model = state.models.find((item) => item.id === modelId);
    if (!model || !isReleasedModel(model) || model.deprecated) return state;
  }
  if (state.freeServingModelId === modelId) return state;

  const s = cloneState(state);
  s.freeServingModelId = modelId;
  if (modelId !== null) {
    const target = s.models.find((item) => item.id === modelId);
    if (target) target.servedFree = true;
  }
  pushNotice(s, "info", "models.servingChanged");
  syncTutorial(s);
  return s;
}

/**
 * Retire a non-flagship model for good. Stops its compute drain. If it was
 * serving Free, Free is reassigned first and loses 5% of users once.
 */
export function deprecateModel(state: GameState, modelId: string): GameState {
  const model = state.models.find((item) => item.id === modelId);
  if (!model || model.deprecated) return state;
  // Only released, non-flagship models can be retired. A model serving Free
  // must be reassigned first.
  if (model.status !== "retired" && model.status !== "mini") return state;
  if (getFreeServingModel(state)?.id === modelId) return state;

  const s = cloneState(state);
  const target = s.models.find((item) => item.id === modelId);
  if (!target) return state;
  const served = target.servedFree === true;
  s.trust = clampTrust(s.trust - TRUST.deprecatePenalty);

  if (served) {
    s.users = Math.max(0, s.users * (1 - BALANCE.distillation.deprecateChurn));
    pushNotice(s, "warn", "models.deprecateChurn");
  } else {
    pushNotice(s, "info", "models.deprecated");
  }
  target.deprecated = true;
  target.deprecatedDay = s.day;
  syncTutorial(s);
  return s;
}

/* -------------------------------------------------------------------------- */
/* Plans, pricing, hype                                                       */
/* -------------------------------------------------------------------------- */

export function setTrainingShare(state: GameState, share: number): GameState {
  if (!Number.isFinite(share)) return state;
  // Board auto-pilot keeps the slider at 50% while the founder steps aside.
  if (state.autopilotDays > 0) return state;
  const clamped = Math.max(0, Math.min(100, Math.round(share)));
  if (clamped === state.trainingShare) return state;
  const s = cloneState(state);
  s.trainingShare = clamped;
  syncTutorial(s);
  return s;
}

function priceDropIfNeeded(
  state: GameState,
  oldPrice: number,
  newPrice: number,
): void {
  if (newPrice >= oldPrice - EPSILON) return;
  if (state.day < state.plans.priceDropReadyDay) return;
  const def = BALANCE.hype.priceDrop;
  addHype(state, def.hype);
  state.plans.priceDropReadyDay = state.day + def.cooldownDays;
  pushNotice(state, "good", "hype.priceDrop", { hype: def.hype });
}

export function setPlanPrice(
  state: GameState,
  plan: "plus" | "pro",
  price: number,
): GameState {
  if (!Number.isFinite(price)) return state;
  const def = getPlan(plan);
  const next = roundMoney(
    Math.max(def.minPrice, Math.min(def.maxPrice, price)),
  );
  const current = plan === "plus" ? state.plans.plusPrice : state.plans.proPrice;
  if (current === next) return state;

  const s = cloneState(state);
  if (plan === "plus") s.plans.plusPrice = next;
  else s.plans.proPrice = next;
  priceDropIfNeeded(s, current, next);
  syncTutorial(s);
  return s;
}

export function setPlanLimit(
  state: GameState,
  plan: "free" | "plus" | "pro",
  limit: number,
): GameState {
  if (!Number.isFinite(limit)) return state;
  const def = getPlan(plan);
  const next = Math.max(
    def.minLimit,
    Math.min(def.maxLimit, Math.round(limit)),
  );
  const current =
    plan === "free"
      ? state.plans.freeLimit
      : plan === "plus"
        ? state.plans.plusLimit
        : state.plans.proLimit;
  if (current === next) return state;

  const s = cloneState(state);
  if (plan === "free") s.plans.freeLimit = next;
  else if (plan === "plus") s.plans.plusLimit = next;
  else s.plans.proLimit = next;
  syncTutorial(s);
  return s;
}

export function setProFlagship(state: GameState, on: boolean): GameState {
  if (state.plans.proFlagship === on) return state;
  const s = cloneState(state);
  s.plans.proFlagship = on;
  syncTutorial(s);
  return s;
}

export function setApiPrice(
  state: GameState,
  kind: "input" | "output",
  price: number,
): GameState {
  if (!Number.isFinite(price)) return state;
  const def = getPlan("api");
  const next = roundMoney(Math.max(def.minPrice, Math.min(def.maxPrice, price)));
  const current =
    kind === "input" ? state.plans.apiInputPrice : state.plans.apiOutputPrice;
  if (current === next) return state;
  const s = cloneState(state);
  if (kind === "input") s.plans.apiInputPrice = next;
  else s.plans.apiOutputPrice = next;
  syncTutorial(s);
  return s;
}

export function runTeaser(state: GameState): GameState {
  if (state.gameOver) return state;
  const def = BALANCE.hype.teaser;
  if (state.cash + EPSILON < def.cost) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - def.cost);
  addHype(s, def.hype);
  pushNotice(s, "good", "hype.teaser", { hype: def.hype });
  syncTutorial(s);
  return s;
}

export function runDemoDay(state: GameState): GameState {
  if (state.gameOver) return state;
  const def = BALANCE.hype.demoDay;
  if (!getLiveModel(state)) return state;
  if (state.day < state.lastDemoDay + INBOX.demoDayCooldownDays) return state;
  if (state.cash + EPSILON < def.cost) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - def.cost);
  s.lastDemoDay = s.day;
  addHype(s, def.hype);
  pushNotice(s, "good", "hype.demoDay", { hype: def.hype });
  syncTutorial(s);
  return s;
}

export function announceModel(
  state: GameState,
  modelId: ModelId,
  datasetId: DatasetId,
  days: number,
): GameState {
  if (state.gameOver || state.announcement) return state;
  if (state.autopilotDays > 0) return state;
  if (!BALANCE.hype.announce.days.includes(days)) return state;
  if (!isModelUnlocked(state, modelId)) return state;
  if (!isDatasetOwned(state, datasetId)) return state;
  if (getModelTier(modelId).id !== modelId) return state;
  if (getDataset(datasetId).id !== datasetId) return state;

  const s = cloneState(state);
  const promisedDay = s.day + days;
  s.announcement = {
    modelId,
    datasetId,
    promisedDay,
    startDay: s.day,
  };
  addHype(s, BALANCE.hype.announce.hype);
  enqueueEvent(s, { type: "announcement_deadline", day: promisedDay + 1 });
  pushNotice(s, "good", "hype.announced", {
    days,
    hype: BALANCE.hype.announce.hype,
  });
  if (s.tutorial.active === "momentum") {
    completeTutorialStep(s, "momentum");
  } else {
    syncTutorial(s);
  }
  return s;
}

export function cancelAnnouncement(state: GameState): GameState {
  if (state.gameOver || !state.announcement) return state;
  const s = cloneState(state);
  s.announcement = null;
  triggerDisappointment(s);
  syncTutorial(s);
  return s;
}

/* -------------------------------------------------------------------------- */
/* Milestone 5 actions: research, opportunities                              */
/* -------------------------------------------------------------------------- */

export function unlockResearchNode(
  state: GameState,
  nodeId: string,
): GameState {
  if (!canUnlockResearch(state, nodeId)) return state;
  const node = getResearchNode(nodeId as ResearchNodeId);
  const s = cloneState(state);
  s.research.rp = Math.max(0, s.research.rp - node.cost);
  if (!s.research.unlocked.includes(node.id)) {
    s.research.unlocked.push(node.id);
  }
  pushNotice(s, "good", "research.unlocked");
  syncTutorial(s);
  return s;
}

export function markThreadRead(state: GameState, threadId: string): GameState {
  const s = cloneState(state);
  if (!markThreadReadDraft(s, threadId)) return state;
  const active = s.tutorial.active;
  if (active === "inboxMail" || active === "worldInbox") {
    completeTutorialStep(s, active);
  } else {
    syncTutorial(s);
  }
  return s;
}

export function respondOpportunity(
  state: GameState,
  accept: boolean,
): GameState {
  const s = cloneState(state);
  if (!respondOpportunityDraft(s, accept)) return state;
  syncTutorial(s);
  return s;
}

/* -------------------------------------------------------------------------- */
/* Milestone 4 actions: Business, IPO, PPA                                    */
/* -------------------------------------------------------------------------- */

export function setBusinessPrice(state: GameState, price: number): GameState {
  if (!Number.isFinite(price)) return state;
  const def = getPlan("business");
  const next = roundMoney(Math.max(def.minPrice, Math.min(def.maxPrice, price)));
  if (next === state.plans.businessPrice) return state;
  const s = cloneState(state);
  s.plans.businessPrice = next;
  syncTutorial(s);
  return s;
}

/** Close the ending screen and keep playing. */
export function dismissEnding(state: GameState): GameState {
  if (state.ending === null || state.endingSeen) return state;
  const s = cloneState(state);
  s.endingSeen = true;
  syncTutorial(s);
  return s;
}

/** Start the nuclear PPA: $2M, 90 days, then power tariff × 0.3 for good. */
export function startPpa(state: GameState): GameState {
  if (state.gameOver) return state;
  if (!isPpaAvailable(state)) return state;
  if (state.cash + EPSILON < PPA.cost) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - PPA.cost);
  s.ppaStatus = "building";
  s.ppaReadyDay = s.day + PPA.buildDays;
  enqueueEvent(s, { type: "ppa_complete", day: s.ppaReadyDay });
  pushNotice(s, "info", "ppa.started", { days: PPA.buildDays });
  syncTutorial(s);
  return s;
}

/**
 * Go public once valuation, daily revenue, and trust are high enough. The
 * raise swings ±30% with the market mood, equity dilutes to 60%, board trust
 * rises by 20, and the run gets its ending.
 */
export function goPublic(state: GameState): GameState {
  if (state.gameOver || state.mode === "sandbox") return state;
  if (state.stage === "ipo") return state;
  if (!getIpoReadiness(state).ready) return state;

  const s = cloneState(state);
  const raise = roundMoney(
    getValuation(s) * FUNDING.ipo.raiseMultiple * getMarketMood(s),
  );
  s.cash = roundMoney(s.cash + raise);
  s.equity = Math.min(s.equity, FUNDING.ipo.postIpoEquity);
  s.boardTrust = Math.min(100, s.boardTrust + FUNDING.ipo.boardTrustGain);
  s.stage = "ipo";
  s.stats.ipoRaised = raise;
  pushNotice(s, "good", "funding.ipo", { amount: raise });
  pushNewsItem(s, "ipo", { amount: raise });
  s.ending = evaluateEnding(s);
  s.endingSeen = false;
  syncTutorial(s);
  return s;
}

/* -------------------------------------------------------------------------- */
/* Milestone 3 actions                                                        */
/* -------------------------------------------------------------------------- */

export function hireCandidate(state: GameState, candidateId: string): GameState {
  const candidate = state.candidates.find((item) => item.id === candidateId);
  if (!candidate) return state;
  if (state.staff.length >= STAFF_ECONOMY.teamCap) return state;
  if (state.cash + EPSILON < STAFF_ECONOMY.recruitingFee) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - STAFF_ECONOMY.recruitingFee);
  s.candidates = s.candidates.filter((item) => item.id !== candidateId);
  s.staff.push({
    ...candidate,
    id: `staff-${s.nextId}`,
    hiredDay: s.day,
    effectMultiplier: 1,
  });
  s.nextId += 1;
  s.stats.staffHired += 1;
  pushNotice(s, "good", "staff.hired", {
    role: candidate.role,
    salary: candidate.salary,
    fee: STAFF_ECONOMY.recruitingFee,
  });
  if (s.tutorial.active === "hire") {
    completeTutorialStep(s, "hire");
  } else {
    syncTutorial(s);
  }
  return s;
}

export function fireStaff(state: GameState, staffId: string): GameState {
  const member = state.staff.find((item) => item.id === staffId);
  if (!member) return state;
  const s = cloneState(state);
  s.staff = s.staff.filter((item) => item.id !== staffId);
  pushNotice(s, "info", "staff.fired", { role: member.role });
  syncTutorial(s);
  return s;
}

export function setForcedCollection(state: GameState, on: boolean): GameState {
  if (state.forcedCollection === on) return state;
  const s = cloneState(state);
  s.forcedCollection = on;
  syncTutorial(s);
  return s;
}

export function rentCloud(state: GameState, units = 1): GameState {
  if (!Number.isFinite(units)) return state;
  const step = Math.max(1, Math.floor(units));
  const cap = getCloudCap(state);
  const current = getEffectiveCloudCompute(state);
  const next = Math.min(cap, current + step);
  if (next <= current + EPSILON) return state;
  const s = cloneState(state);
  s.cloudCompute = next;
  pushNotice(s, "info", "cloud.rented", {
    units: next - current,
    cost: next * CLOUD_RENTAL.costPerComputeDay,
  });
  syncTutorial(s);
  return s;
}

export function cancelCloud(state: GameState, units?: number): GameState {
  if (units !== undefined && !Number.isFinite(units)) return state;
  const current = getEffectiveCloudCompute(state);
  const next =
    units === undefined
      ? 0
      : Math.max(0, current - Math.max(1, Math.floor(units)));
  if (next >= current - EPSILON && state.cloudCompute <= next) return state;
  const s = cloneState(state);
  const removed = state.cloudCompute - next;
  s.cloudCompute = next;
  pushNotice(s, "info", "cloud.canceled", {
    units: Math.max(0, removed),
    cost: next * CLOUD_RENTAL.costPerComputeDay,
  });
  syncTutorial(s);
  return s;
}

export function buyDataCenter(
  state: GameState,
  regionId: ContinentId,
): GameState {
  if (state.gameOver) return state;
  const region = getRegion(state, regionId);
  if (!region || isHomeRegion(state, regionId) || region.dataCenter) {
    return state;
  }
  const cost = getDataCenterPurchaseCost();
  if (state.cash + EPSILON < cost) return state;

  const s = cloneState(state);
  const dc = buildDataCenter(s, regionId);
  if (!dc) return state;
  s.nextId += 5; // dc id + four installed GPU ids
  s.cash = roundMoney(s.cash - cost);
  const target = s.regions.find((item) => item.id === regionId);
  if (!target) return state;
  target.dataCenter = dc;
  s.stats.dataCentersBuilt += 1;
  pushNotice(s, "good", "regions.dcBuilt", { cost });
  syncTutorial(s);
  return s;
}

export function respondIncident(
  state: GameState,
  response: IncidentResponse,
): GameState {
  if (!state.pendingIncident) return state;

  const s = cloneState(state);
  s.pendingIncident = null;

  if (response === "postmortem") {
    if (state.cash + EPSILON < TRUST.postmortem.cost) return state;
    s.cash = roundMoney(s.cash - TRUST.postmortem.cost);
    s.trust = clampTrust(s.trust + TRUST.postmortem.trustGain);
    addHype(s, -TRUST.postmortem.hypePenalty);
    s.stats.postmortems += 1;
    pushNotice(s, "info", "incident.postmortem", {
      cost: TRUST.postmortem.cost,
      trust: TRUST.postmortem.trustGain,
    });
  } else {
    s.stats.deniedIncidents += 1;
    const leak = nextRandom(s) < TRUST.deny.leakChance;
    if (leak) {
      s.trust = clampTrust(s.trust - TRUST.deny.leakTrustPenalty);
      s.stats.incidentLeaks += 1;
      pushNotice(s, "bad", "incident.leak", {
        trust: TRUST.deny.leakTrustPenalty,
      });
    } else {
      pushNotice(s, "info", "incident.denied");
    }
  }

  syncTutorial(s);
  return s;
}

export function matchPriceWar(state: GameState, warId: string): GameState {
  const s = cloneState(state);
  if (!matchPriceWarDraft(s, warId)) return state;
  syncTutorial(s);
  return s;
}

export function resolvePoach(state: GameState, matched: boolean): GameState {
  const s = cloneState(state);
  if (!resolvePoachDraft(s, matched)) return state;
  syncTutorial(s);
  return s;
}

export function shipOpenWeights(state: GameState, waveId: string): GameState {
  const s = cloneState(state);
  if (!shipOpenWeightsDraft(s, waveId)) return state;
  syncTutorial(s);
  return s;
}

/* -------------------------------------------------------------------------- */
/* Goal and tutorial                                                          */
/* -------------------------------------------------------------------------- */

export function dismissGoalSummary(state: GameState): GameState {
  if (!state.goal.reached || state.goal.summarySeen) return state;
  const s = cloneState(state);
  s.goal.summarySeen = true;
  return s;
}

export function skipTutorialStep(state: GameState): GameState {
  const active = state.tutorial.active;
  if (!active || state.tutorial.disabled) return state;
  const s = cloneState(state);
  if (!s.tutorial.completed.includes(active)) {
    s.tutorial.completed.push(active);
  }
  s.tutorial.active = null;
  syncTutorial(s);
  return s;
}

export function disableTutorial(state: GameState): GameState {
  if (state.tutorial.disabled) return state;
  const s = cloneState(state);
  s.tutorial.disabled = true;
  s.tutorial.active = null;
  return s;
}

