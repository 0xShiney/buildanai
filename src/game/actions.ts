import { BALANCE } from "../data/balance";
import { getDataset } from "../data/datasets";
import { getGpuTier, GPU_TIER_IDS } from "../data/gpus";
import { getModelTier } from "../data/models";
import { getPlan } from "../data/plans";
import {
  getMetrics,
  getTemperatureC,
  isDatasetOwned,
  isModelUnlocked,
} from "./derived";
import { enqueueEvent, pushNotice, roundMoney } from "./events";
import {
  addHype,
  getReleaseHypeBonus,
  triggerDisappointment,
} from "./hype";
import { getLeaderboard } from "./leaderboard";
import { EPSILON, nextBetween, nextRandom } from "./rng";
import {
  getFreeServingModel,
  getLiveModel,
  isReleasedModel,
} from "./serving";
import { cloneState } from "./state";
import { completeTutorialStep, syncTutorial } from "./tutorial";
import { getScoreBasePart } from "./training";
import type {
  DatasetId,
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
  change: { loadChanged: boolean; coolingChanged: boolean },
): void {
  const metrics = getMetrics(state);

  if (
    metrics.totalKW > metrics.powerCapacityKW + EPSILON &&
    !state.rack.breakerTripped
  ) {
    state.rack.breakerOn = false;
    state.rack.breakerTripped = true;
    pushNotice(state, "bad", "power.breakerTripped");
  } else if (state.rack.breakerTripped) {
    state.rack.breakerOn = false;
  }

  if (change.loadChanged || change.coolingChanged) {
    const tempC = getTemperatureC(state);
    const shutdownNow = tempC >= BALANCE.heat.shutdownAtC - EPSILON;
    if (shutdownNow && !state.rack.rackShutdown) {
      pushNotice(state, "bad", "heat.shutdown");
    } else if (!shutdownNow && state.rack.rackShutdown) {
      pushNotice(state, "good", "heat.recovered");
    }
    state.rack.rackShutdown = shutdownNow;
  }
}

function firstFreeSlot(gpus: GameState["rack"]["gpus"]): number {
  const used = new Set(gpus.map((gpu) => gpu.slot));
  for (let slot = 0; slot < BALANCE.gpuSlots; slot += 1) {
    if (!used.has(slot)) return slot;
  }
  return BALANCE.gpuSlots;
}

/* -------------------------------------------------------------------------- */
/* Hardware                                                                   */
/* -------------------------------------------------------------------------- */

export function buyGpu(state: GameState, tierId: GpuTierId): GameState {
  if (!GPU_TIER_IDS.includes(tierId)) return state;
  const tier = getGpuTier(tierId);
  // Inventory is not capped. Only installed cards compete for the four rack slots.
  if (state.cash + EPSILON < tier.price) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - tier.price);
  s.rack.inventory.push(tierId);
  return s;
}

export function installGpu(state: GameState, inventoryIndex = 0): GameState {
  const tierId = state.rack.inventory[inventoryIndex];
  if (!tierId) return state;
  if (state.rack.gpus.length >= BALANCE.gpuSlots) return state;

  const s = cloneState(state);
  s.rack.inventory.splice(inventoryIndex, 1);
  s.rack.gpus.push({
    id: `gpu-${s.nextId}`,
    tier: tierId,
    enabled: true,
    slot: firstFreeSlot(s.rack.gpus),
  });
  s.nextId += 1;
  s.rack.gpus.sort((a, b) => a.slot - b.slot);
  s.stats.installs += 1;

  afterHardwareChange(s, { loadChanged: true, coolingChanged: false });
  completeTutorialStep(s, "install");
  return s;
}

export function uninstallGpu(state: GameState, instanceId: string): GameState {
  const index = state.rack.gpus.findIndex((gpu) => gpu.id === instanceId);
  if (index < 0) return state;

  const s = cloneState(state);
  const [removed] = s.rack.gpus.splice(index, 1);
  s.rack.inventory.push(removed.tier);
  afterHardwareChange(s, { loadChanged: true, coolingChanged: false });
  syncTutorial(s);
  return s;
}

export function toggleGpu(state: GameState, instanceId: string): GameState {
  const index = state.rack.gpus.findIndex((gpu) => gpu.id === instanceId);
  if (index < 0) return state;

  const s = cloneState(state);
  s.rack.gpus[index].enabled = !s.rack.gpus[index].enabled;
  afterHardwareChange(s, { loadChanged: true, coolingChanged: false });
  syncTutorial(s);
  return s;
}

export function upgradePower(state: GameState): GameState {
  if (
    state.rack.powerCapacityKW >=
    BALANCE.power.upgradedCapacityKW - EPSILON
  ) {
    return state;
  }
  if (state.cash + EPSILON < BALANCE.power.upgradeCost) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - BALANCE.power.upgradeCost);
  s.rack.powerCapacityKW = BALANCE.power.upgradedCapacityKW;
  pushNotice(s, "good", "power.upgraded");
  syncTutorial(s);
  return s;
}

export function upgradeCooling(state: GameState): GameState {
  if (state.rack.cooling === "crac") return state;
  if (state.cash + EPSILON < BALANCE.cooling.cracCost) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - BALANCE.cooling.cracCost);
  s.rack.cooling = "crac";
  afterHardwareChange(s, { loadChanged: false, coolingChanged: true });
  pushNotice(s, "good", "cooling.cracInstalled");
  syncTutorial(s);
  return s;
}

/**
 * Flip the breaker. Turning it on only works when load fits under capacity and
 * the rack is not shut down by heat. Turning it off manually always works.
 */
export function setBreaker(state: GameState, on: boolean): GameState {
  if (!on) {
    if (!state.rack.breakerOn) return state;
    const s = cloneState(state);
    s.rack.breakerOn = false;
    pushNotice(s, "info", "power.switchedOff");
    syncTutorial(s);
    return s;
  }

  if (state.rack.breakerOn && !state.rack.breakerTripped) return state;
  const metrics = getMetrics(state);
  const unsafe =
    metrics.totalKW > metrics.powerCapacityKW + EPSILON ||
    metrics.shutdown ||
    state.rack.rackShutdown ||
    metrics.temperatureC >= BALANCE.heat.shutdownAtC - EPSILON;
  if (unsafe) return state;

  const s = cloneState(state);
  s.rack.breakerOn = true;
  s.rack.breakerTripped = false;
  pushNotice(s, "good", "power.breakerReset");
  syncTutorial(s);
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
    Math.ceil(tier.work * BALANCE.distillation.workFraction - EPSILON),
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
  if (model.status !== "retired" && model.status !== "mini") return state;

  const s = cloneState(state);
  const wasServingFree = getFreeServingModel(state)?.id === modelId;
  const target = s.models.find((item) => item.id === modelId);
  if (!target) return state;

  if (wasServingFree) {
    s.freeServingModelId = null;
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
  if (state.cash + EPSILON < def.cost) return state;

  const s = cloneState(state);
  s.cash = roundMoney(s.cash - def.cost);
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
/* Funding                                                                    */
/* -------------------------------------------------------------------------- */

export function acceptOffer(state: GameState, offerId: string): GameState {
  const offer = state.fundingOffers.find((o) => o.id === offerId);
  if (!offer) return state;
  if (offer.status !== "pending" && offer.status !== "declined") return state;
  if (
    offer.status === "declined" &&
    offer.expiresAt !== undefined &&
    state.day >= offer.expiresAt
  ) {
    return state;
  }

  const s = cloneState(state);
  const target = s.fundingOffers.find((o) => o.id === offerId);
  if (!target) return state;
  target.status = "accepted";
  target.expiresAt = undefined;
  s.cash = roundMoney(s.cash + target.amount);
  s.stats.fundingRaised += target.amount;
  pushNotice(s, "good", "funding.accepted");
  syncTutorial(s);
  return s;
}

export function declineOffer(state: GameState, offerId: string): GameState {
  const offer = state.fundingOffers.find((o) => o.id === offerId);
  if (!offer || offer.status !== "pending") return state;

  const s = cloneState(state);
  const target = s.fundingOffers.find((o) => o.id === offerId);
  if (!target) return state;
  const expiresAt = s.day + BALANCE.funding.expiryDays;
  target.status = "declined";
  target.expiresAt = expiresAt;
  enqueueEvent(s, { type: "funding_expire", day: expiresAt, offerId });
  pushNotice(s, "info", "funding.declined", {
    days: BALANCE.funding.expiryDays,
  });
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

