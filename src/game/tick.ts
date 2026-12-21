import { BALANCE } from "../data/balance";
import { getCity } from "../data/cities";
import { getDataset } from "../data/datasets";
import { CLOUD_RENTAL, RED_TEAM, RIVALS } from "../data/m3";
import { BUSINESS } from "../data/m4";
import { RESEARCH } from "../data/research";
import { getModelTier } from "../data/models";
import { PLAN_ECONOMY } from "../data/plans";
import { STAFF_ECONOMY } from "../data/staff";
import {
  processBoardCheck,
  processCoupPromiseCheck,
  tickAutopilot,
} from "./board";
import { getBusinessMonthlyChurn, getBusinessSeatGrowth, isBusinessUnlocked } from "./business";
import {
  computeGapBase,
  gapAfterSafety,
} from "./capability";
import { getMetrics, getUserCap, type Metrics } from "./derived";
import { applyEnterpriseDay, processEnterpriseCheck } from "./enterprise";
import {
  evaluateFunding,
  expireOfferDraft,
  processKpiCheck,
} from "./funding";
import {
  processInboxCheck,
  processMonthlyInbox,
  processOpportunityCheck,
} from "./inbox";
import {
  getResearchRpPerDay,
  getSyntheticQualityBonus,
} from "./research";
import {
  getPlanTargets,
  isApiUnlocked,
  monthlyToDailyChurn,
} from "./economy";
import { enqueueEvent, pushNewsItem, pushNotice, roundMoney } from "./events";
import {
  decayHype,
  getDisappointmentChurn,
  getGrowthMultiplier,
  triggerDisappointment,
} from "./hype";
import { driftCompetitors } from "./leaderboard";
import { getOpenWeightsGrowthFactor } from "./market";
import {
  getRegionGrowthFactor,
  getRegionStatuses,
} from "./regions";
import {
  nextRivalDelay,
  processRivalAction,
  scheduleRivalAction,
} from "./rivals";
import { EPSILON, nextBetween } from "./rng";
import {
  getBenchmarkHackerCount,
  getMarketingBonus,
  getSalesBonus,
  getSafetyStaffCount,
  refreshCandidates,
} from "./staff";
import {
  getFreeServingModel,
  getLiveModel,
} from "./serving";
import { cloneState } from "./state";
import { evaluateEnding, updateStage } from "./stages";
import {
  applyForcedCollectionDay,
  getTrustChurnMultiplier,
  rollIncidents,
} from "./trust";
import { syncTutorial } from "./tutorial";
import {
  computeRunScore,
  makeCategoryScores,
  round1,
} from "./training";
import {
  processWorldEvent,
  tickWorldDay,
} from "./world";
import type { GameState, ModelRecord, TrainingRun } from "./types";

function ensureDecisionEventDue(
  state: GameState,
  runId: string,
  index: number,
  day: number,
): void {
  const existing = state.events.find(
    (event) =>
      event.type === "training_decision" &&
      event.runId === runId &&
      event.index === index,
  );
  if (existing) {
    existing.day = day;
    state.events.sort((a, b) => a.day - b.day || a.id - b.id);
  } else {
    enqueueEvent(state, { type: "training_decision", day, runId, index });
  }
}

/**
 * One day of Free users and inference.
 * - If demand exceeds inference capacity: Free loses 3% and latency climbs.
 * - Otherwise: grows by max(5, users × 0.08) × (1 − users / userCap),
 *   × free limit factor × hype growth multiplier, with a 2-day migration dip.
 * - Disappointment churn applies to every plan for 7 days.
 */
function applyUserDay(state: GameState, metrics: Metrics): void {
  const live = metrics.liveModel;
  if (!live) {
    state.overloadStreak = 0;
    return;
  }

  const userCap = Math.max(0, live.userCap);
  const trustMult = getTrustChurnMultiplier(state);
  const churnDis = Math.min(
    0.95,
    getDisappointmentChurn(state) * trustMult,
  );
  const overloadChurn = Math.min(
    0.95,
    BALANCE.users.overloadChurn * trustMult,
  );
  if (metrics.overloaded) {
    state.users = Math.max(
      0,
      state.users * (1 - overloadChurn) * (1 - churnDis),
    );
    state.overloadStreak += 1;
    state.stats.daysOverloaded += 1;
  } else {
    state.overloadStreak = 0;
    const headroom =
      userCap <= EPSILON ? 0 : Math.max(0, 1 - state.users / userCap);
    let gain =
      Math.max(BALANCE.users.minGrowth, state.users * BALANCE.users.baseGrowth) *
      headroom;
    if (state.migrationDipDays > 0) {
      gain *= BALANCE.users.migrationDipFactor;
    }
    gain *= state.plans.freeLimit / PLAN_ECONOMY.freeLimitRef;
    gain *= getGrowthMultiplier(state);
    gain *= 1 + getMarketingBonus(state);
    gain *= getOpenWeightsGrowthFactor(state);
    gain *= getRegionGrowthFactor(state, metrics);
    // Grid outage response: Free growth halts while the chosen tier is cut.
    if (state.world.freeGrowthHaltDays > 0) gain = 0;
    state.users = Math.min(userCap, state.users + gain);
    if (churnDis > 0) {
      state.users = Math.max(0, state.users * (1 - churnDis));
    }
  }

  if (state.migrationDipDays > 0) {
    state.migrationDipDays -= 1;
  }
}

/**
 * One day of paid plans: move toward targets, then apply churn.
 * Plus/Pro churn monthly rates plus latency churn; API churns 10%/day after
 * 3+ days above 90% utilization. Disappointment churn stacks on top.
 */
function applyPlanDay(state: GameState, metrics: Metrics): void {
  const growthMult = getGrowthMultiplier(state);
  const trustMult = getTrustChurnMultiplier(state);
  const scaleChurn = (rate: number) => Math.min(0.95, rate * trustMult);
  const churnDis = scaleChurn(getDisappointmentChurn(state));
  const latencyChurn = metrics.overloaded
    ? scaleChurn(BALANCE.users.overloadChurn)
    : 0;
  const flagshipScore = metrics.liveModel?.score ?? 0;
  const targets = getPlanTargets(state, flagshipScore);
  const speed = PLAN_ECONOMY.conversionSpeedPerDay;

  const move = (current: number, target: number, growFactor = 1): number => {
    const delta = (target - current) * speed;
    return current + (delta > 0 ? delta * growFactor : delta);
  };

  if (state.plansUnlocked) {
    state.plans.plusUsers = move(state.plans.plusUsers, targets.plus);
  }
  const plusChurn = scaleChurn(monthlyToDailyChurn(PLAN_ECONOMY.plusMonthlyChurn));
  state.plans.plusUsers = Math.max(
    0,
    state.plans.plusUsers * (1 - plusChurn) * (1 - latencyChurn) * (1 - churnDis),
  );

  if (flagshipScore + EPSILON >= PLAN_ECONOMY.proMinFlagshipScore) {
    state.plans.proUsers = move(state.plans.proUsers, targets.pro);
  }
  const proChurn = scaleChurn(monthlyToDailyChurn(PLAN_ECONOMY.proMonthlyChurn));
  state.plans.proUsers = Math.max(
    0,
    state.plans.proUsers * (1 - proChurn) * (1 - latencyChurn) * (1 - churnDis),
  );

  if (isApiUnlocked(state, flagshipScore)) {
    state.plans.apiCustomers = move(
      state.plans.apiCustomers,
      targets.api,
      growthMult * (1 + getSalesBonus(state)),
    );
  }
  if (
    metrics.liveModel &&
    metrics.utilization >
      PLAN_ECONOMY.api.reliabilityUtilization + EPSILON
  ) {
    state.plans.apiOverloadStreak += 1;
  } else {
    state.plans.apiOverloadStreak = 0;
  }
  const reliabilityChurn =
    state.plans.apiOverloadStreak >= PLAN_ECONOMY.api.reliabilityDays
      ? scaleChurn(PLAN_ECONOMY.api.reliabilityChurn)
      : 0;
  state.plans.apiCustomers = Math.max(
    0,
    state.plans.apiCustomers *
      (1 - reliabilityChurn) *
      (1 - latencyChurn) *
      (1 - churnDis),
  );
}

/**
 * One day of Business seats: sales-led growth while at least one Sales staff
 * is on the team, then each seat pays the monthly price split by day.
 */
function applyBusinessDay(state: GameState, metrics: Metrics): void {
  const trustMult = getTrustChurnMultiplier(state);
  const scaleChurn = (rate: number) => Math.min(0.95, rate * trustMult);
  const churnDis = scaleChurn(getDisappointmentChurn(state));
  const latencyChurn = metrics.overloaded
    ? scaleChurn(BALANCE.users.overloadChurn)
    : 0;
  if (isBusinessUnlocked(state) && metrics.liveModel) {
    state.plans.businessSeats = Math.min(
      BUSINESS.maxSeats,
      state.plans.businessSeats + getBusinessSeatGrowth(state),
    );
  }
  const churn = scaleChurn(getBusinessMonthlyChurn());
  state.plans.businessSeats = Math.max(
    0,
    state.plans.businessSeats * (1 - churn) * (1 - latencyChurn) * (1 - churnDis),
  );
}

function completeRun(state: GameState): void {
  const run = state.activeRun;
  if (!run) return;

  const market = getCity(state.company.cityId).market;

  if (run.kind === "distill") {
    const source = state.models.find((model) => model.id === run.distillFrom);
    if (!source) {
      state.activeRun = null;
      return;
    }
    const rules = BALANCE.distillation;
    const score = round1(Math.max(0.5, source.score * rules.scoreFactor));
    const categoryScores = {
      chat: round1(source.categoryScores.chat * rules.scoreFactor),
      code: round1(source.categoryScores.code * rules.scoreFactor),
      reasoning: round1(source.categoryScores.reasoning * rules.scoreFactor),
    };
    const mini: ModelRecord = {
      id: `model-${state.nextId}`,
      tierId: source.tierId,
      datasetId: source.datasetId,
      score,
      categoryScores,
      inferenceWeight: source.inferenceWeight / rules.weightDivisor,
      userCap: Math.round(getUserCap(score, market)),
      status: "mini",
      revealed: true,
      createdDay: state.day,
      distilledFrom: source.id,
      gap: 0,
      trueCapability: score,
      safetyShare: 0,
      gapBase: 0,
      redTeamDone: false,
      trueCapabilityRevealed: true,
    };
    state.nextId += 1;
    state.models.push(mini);
    state.lastRun = {
      ...run,
      workTotal: run.workTotal,
      workDone: run.workTotal,
      pendingDecision: null,
      completedDay: state.day,
    };
    state.activeRun = null;
    state.stats.totalTrained += 1;
    state.stats.distillations += 1;
    pushNotice(state, "good", "distill.completed");
    return;
  }

  const tier = getModelTier(run.modelId);
  const swing = nextBetween(
    state,
    -BALANCE.training.randomScoreSwing,
    BALANCE.training.randomScoreSwing,
  );
  const score = computeRunScore(state, run, swing);
  const categoryScores = makeCategoryScores(score, state);
  const userCap = Math.round(getUserCap(score, market));
    const quality =
    getDataset(run.datasetId).quality +
    getSyntheticQualityBonus(state, run.datasetId) +
    (run.dataQualityBonus ?? 0) +
    (run.flywheelBonus ?? 0);
  const gapBase = computeGapBase(
    quality,
    getBenchmarkHackerCount(state),
    getSafetyStaffCount(state),
  );
  const safetyShare = RED_TEAM.defaultSafetyShare;
  const gap = gapAfterSafety(gapBase, safetyShare);

  const model: ModelRecord = {
    id: `model-${state.nextId}`,
    tierId: run.modelId,
    datasetId: run.datasetId,
    score,
    categoryScores,
    inferenceWeight: tier.inferenceWeight,
    userCap,
    status: "trained",
    revealed: false,
    createdDay: state.day,
    gap,
    trueCapability: round1(score - gap),
    safetyShare,
    gapBase,
    redTeamDone: false,
    trueCapabilityRevealed: false,
  };
  state.nextId += 1;
  state.models.push(model);

  state.lastRun = {
    ...run,
    workTotal: run.workTotal,
    workDone: run.workTotal,
    pendingDecision: null,
    completedDay: state.day,
  };
  state.activeRun = null;
  state.stats.totalTrained += 1;
  state.stats.bestScore = Math.max(state.stats.bestScore, score);

  // Completing a training run grants Research Points: work / 5.
  const rpGain = tier.work / RESEARCH.rpPerWork;
  state.research.rp += rpGain;
  state.research.totalRpEarned += rpGain;

  if (
    score + EPSILON >= BALANCE.leaderboard.frontierScore &&
    !state.leaderboardUnlocked
  ) {
    state.leaderboardUnlocked = true;
  }
  pushNotice(state, "good", "training.completed");
}

/**
 * Advance training by one day. Progress stops at the next decision threshold
 * until that decision has been shown and resolved. Distillation runs have no
 * decisions, so they go straight to completion.
 */
function progressTraining(state: GameState, speed: number): void {
  const run = state.activeRun;
  if (!run || speed <= EPSILON) return;

  const hasNext = run.decisionsTriggered < run.decisionThresholds.length;
  if (hasNext) {
    const nextThresholdWork =
      run.decisionThresholds[run.decisionsTriggered] * run.workTotal;
    if (run.workDone + EPSILON >= nextThresholdWork) {
      ensureDecisionEventDue(state, run.id, run.decisionsTriggered, state.day + 1);
      return;
    }
    run.workDone = Math.min(nextThresholdWork, run.workDone + speed);
    if (run.workDone + EPSILON >= nextThresholdWork) {
      run.workDone = nextThresholdWork;
      ensureDecisionEventDue(state, run.id, run.decisionsTriggered, state.day + 1);
    }
    return;
  }

  run.workDone = Math.min(run.workTotal, run.workDone + speed);
  if (run.workDone + EPSILON >= run.workTotal) {
    run.workDone = run.workTotal;
    completeRun(state);
  }
}

function processEvents(state: GameState): { pausedByDecision: boolean } {
  const due = state.events
    .filter((event) => event.day <= state.day)
    .sort((a, b) => a.day - b.day || a.id - b.id);
  state.events = state.events.filter((event) => event.day > state.day);

  let pausedByDecision = false;

  for (let index = 0; index < due.length; index += 1) {
    const event = due[index];
    // Only critical dialogs freeze the world. Actionable inbox items do not
    // block time; the remaining due events move to tomorrow.
    if (state.pendingIncident || state.pendingCoup) {
      for (const rest of due.slice(index)) {
        state.events.push({
          ...rest,
          id: state.nextEventId,
          day: Math.max(state.day + 1, rest.day + 1),
        });
        state.nextEventId += 1;
      }
      break;
    }
    switch (event.type) {
      case "training_decision": {
        const run: TrainingRun | null = state.activeRun;
        if (!run || run.id !== event.runId) break;
        if (event.index < run.decisionsTriggered) break;

        const thresholdWork =
          run.decisionThresholds[event.index] * run.workTotal;
        const reached = run.workDone + EPSILON >= thresholdWork;
        if (event.index > run.decisionsTriggered || !reached) {
          enqueueEvent(state, {
            type: "training_decision",
            day: state.day + 1,
            runId: run.id,
            index: event.index,
          });
          break;
        }

        run.pendingDecision = {
          index: event.index,
          kind: run.decisionKinds[event.index],
        };
        run.decisionsTriggered = event.index + 1;
        pausedByDecision = true;
        break;
      }
      case "funding_expire": {
        const offer = state.fundingOffers.find((o) => o.id === event.offerId);
        if (offer && (offer.status === "pending" || offer.status === "declined")) {
          if (!expireOfferDraft(state, offer.id)) {
            if (offer.expiresAt !== undefined) {
              enqueueEvent(state, {
                type: "funding_expire",
                day: offer.expiresAt,
                offerId: offer.id,
              });
            }
          }
        }
        break;
      }
      case "inbox_check": {
        processInboxCheck(state);
        break;
      }
      case "opportunity_check": {
        processOpportunityCheck(state);
        break;
      }
      case "funding_check": {
        evaluateFunding(state);
        enqueueEvent(state, { type: "funding_check", day: state.day + 1 });
        break;
      }
      case "kpi_check": {
        processKpiCheck(state);
        break;
      }
      case "board_check": {
        processBoardCheck(state);
        break;
      }
      case "coup_promise_check": {
        processCoupPromiseCheck(state);
        break;
      }
      case "world_event": {
        processWorldEvent(state);
        break;
      }
      case "enterprise_check": {
        processEnterpriseCheck(state);
        break;
      }
      case "ppa_complete": {
        if (state.ppaStatus === "building") {
          state.ppaStatus = "active";
          state.ppaReadyDay = null;
          state.stats.ppaBuilt += 1;
          pushNotice(state, "good", "ppa.complete");
          pushNewsItem(state, "ppa");
        }
        break;
      }
      case "goal_check": {
        if (!state.goal.reached) {
          if (state.users + EPSILON >= BALANCE.goal.users) {
            state.goal.reached = true;
            state.goal.summarySeen = false;
            state.goal.reachedDay = state.day;
            pushNotice(state, "good", "goal.reached");
          } else {
            enqueueEvent(state, { type: "goal_check", day: state.day + 1 });
          }
        }
        break;
      }
      case "announcement_deadline": {
        if (state.announcement && state.day > state.announcement.promisedDay) {
          state.announcement = null;
          triggerDisappointment(state);
        }
        break;
      }
      case "competitor_release": {
        if (!state.leaderboardUnlocked) {
          state.leaderboardUnlocked = true;
          pushNotice(state, "info", "leaderboard.unlocked");
        }
        break;
      }
      case "competitor_drift": {
        driftCompetitors(state);
        enqueueEvent(state, {
          type: "competitor_drift",
          day: state.day + BALANCE.leaderboard.driftEveryDays,
        });
        break;
      }
      case "staff_refresh": {
        refreshCandidates(state);
        enqueueEvent(state, {
          type: "staff_refresh",
          day: state.day + STAFF_ECONOMY.refreshEveryDays,
        });
        break;
      }
      case "incident_check": {
        rollIncidents(state);
        enqueueEvent(state, { type: "incident_check", day: state.day + 1 });
        break;
      }
      case "rival_action": {
        // One global rival cooldown: no two rival actions within 7 days.
        const readyDay = state.lastRivalActionDay + RIVALS.globalCooldownDays;
        if (state.day < readyDay) {
          enqueueEvent(state, {
            type: "rival_action",
            labId: event.labId,
            day: Math.max(state.day + 1, readyDay),
          });
          break;
        }
        const done = processRivalAction(state, event.labId);
        if (done) state.lastRivalActionDay = state.day;
        scheduleRivalAction(
          state,
          event.labId,
          state.day + nextRivalDelay(state, event.labId),
        );
        break;
      }
    }
  }

  return { pausedByDecision };
}

/**
 * Advance the simulation by one game day. Pure: never mutates the input.
 * A pending decision or a game over freezes the simulation.
 */
export function tick(state: GameState): GameState {
  if (
    state.gameOver ||
    state.activeRun?.pendingDecision ||
    state.pendingIncident ||
    state.pendingCoup ||
    (state.ending !== null && !state.endingSeen)
  ) {
    return state;
  }

  const s = cloneState(state);
  s.day += 1;

  // World effects count down first: today's prices and outages are current.
  tickWorldDay(s);

  const metrics = getMetrics(s);

  // 1. Daily cash: fixed costs, compute, payroll, cloud rental, plan revenue.
  s.cash = roundMoney(
    s.cash - metrics.totalCostPerDay + metrics.dailyRevenue,
  );
  s.stats.lifetimeRevenue = roundMoney(
    s.stats.lifetimeRevenue + metrics.dailyRevenue,
  );
  if (metrics.cloudCompute > EPSILON) s.stats.cloudDays += 1;

  // 2. Free users, then paid plan users, Business seats, and contracts.
  applyUserDay(s, metrics);
  applyPlanDay(s, metrics);
  applyBusinessDay(s, metrics);
  applyEnterpriseDay(s);

  // 3. Hype decay, disappointment countdown, forced collection drain.
  decayHype(s);
  applyForcedCollectionDay(s);
  if (s.disappointment.daysLeft > 0) {
    s.disappointment.daysLeft -= 1;
    if (s.disappointment.daysLeft === 0) s.disappointment.churn = 0;
  }

  // Active rival effects count down before today's new actions.
  for (const war of s.priceWars) war.daysLeft -= 1;
  s.priceWars = s.priceWars.filter((war) => war.daysLeft > 0);
  for (const wave of s.openWeightsWaves) wave.daysLeft -= 1;
  s.openWeightsWaves = s.openWeightsWaves.filter((wave) => wave.daysLeft > 0);

  // 4. Date-keyed events: decisions, funding, goal, incidents, rivals, staff,
  //    world events, Enterprise prospects, and the board.
  const { pausedByDecision } = processEvents(s);

  // Board auto-pilot from stepping aside: slider at 50%, no announcements.
  if (!pausedByDecision) tickAutopilot(s);

  // Research income: researchers (+1 RP/day each) and university deals.
  if (!pausedByDecision) {
    const rpGain = getResearchRpPerDay(s);
    if (rpGain > EPSILON) {
      s.research.rp += rpGain;
      s.research.totalRpEarned += rpGain;
    }
    if (s.research.universityDays > 0) s.research.universityDays -= 1;
    processMonthlyInbox(s);
  }

  // 5. Training progress for today.
  if (!pausedByDecision && s.activeRun && !s.activeRun.pendingDecision) {
    progressTraining(s, metrics.trainingSpeed);
  }

  // Track which released model ever served Free (for retirement churn).
  const freeServing = getFreeServingModel(s);
  if (freeServing) {
    const record = s.models.find((model) => model.id === freeServing.id);
    if (record) record.servedFree = true;
  }

  // 6. Unlocks, stage-ups, and peak stats.
  if (
    !s.plansUnlocked &&
    s.users + EPSILON >= PLAN_ECONOMY.plusUnlockUsers
  ) {
    s.plansUnlocked = true;
  }
  if (s.stats.businessUnlockedDay === undefined && isBusinessUnlocked(s)) {
    s.stats.businessUnlockedDay = s.day;
  }
  updateStage(s);
  s.stats.peakUsers = Math.max(s.stats.peakUsers, s.users);
  if (!s.stats.apiUnlocked) {
    const flagship = getLiveModel(s);
    if (
      flagship &&
      flagship.score + EPSILON >= PLAN_ECONOMY.api.minScore &&
      s.hype + EPSILON >= PLAN_ECONOMY.api.minHype
    ) {
      s.stats.apiUnlocked = true;
    }
  }

  // 7. Bankruptcy: 10 days negative gives one bridge loan; the second is game over.
  if (s.cash < 0) {
    s.negativeDays += 1;
    if (s.negativeDays >= BALANCE.loan.negativeDaysLimit) {
      if (!s.bridgeUsed) {
        s.bridgeUsed = true;
        s.cash = roundMoney(s.cash + BALANCE.loan.bridgeAmount);
        s.negativeDays = 0;
        pushNotice(s, "warn", "loan.bridge");
      } else {
        s.gameOver = true;
        s.ending = evaluateEnding(s);
        s.endingSeen = true;
        pushNotice(s, "bad", "loan.gameOver");
      }
    }
  } else {
    s.negativeDays = 0;
  }

  // 7b. M3 streaks: sustained high inference load and red regions.
  if (
    metrics.liveModel &&
    (metrics.overloaded ||
      metrics.utilization > CLOUD_RENTAL.tutorialUtilization + EPSILON)
  ) {
    s.rackUtilStreak += 1;
  } else {
    s.rackUtilStreak = 0;
  }
  if (getRegionStatuses(s).some((status) => status.red)) {
    s.regionRedStreak += 1;
  } else {
    s.regionRedStreak = 0;
  }

  // 8. Tutorial pointer follows the new state.
  syncTutorial(s);

  return s;
}

