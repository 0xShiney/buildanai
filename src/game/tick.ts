import { BALANCE } from "../data/balance";
import { getCity } from "../data/cities";
import { getModelTier } from "../data/models";
import { PLAN_ECONOMY } from "../data/plans";
import { getMetrics, getUserCap, type Metrics } from "./derived";
import {
  getPlanTargets,
  isApiUnlocked,
  monthlyToDailyChurn,
} from "./economy";
import { enqueueEvent, pushNotice, roundMoney } from "./events";
import {
  decayHype,
  getDisappointmentChurn,
  getGrowthMultiplier,
  triggerDisappointment,
} from "./hype";
import { driftCompetitors } from "./leaderboard";
import { EPSILON, nextBetween } from "./rng";
import { getLiveModel } from "./serving";
import { cloneState } from "./state";
import { syncTutorial } from "./tutorial";
import {
  computeFinalScore,
  makeCategoryScores,
  round1,
} from "./training";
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

function hasOfferForTier(state: GameState, tierId: string): boolean {
  return state.fundingOffers.some((offer) => offer.tierId === tierId);
}

function allFundingTiersOffered(state: GameState): boolean {
  return BALANCE.funding.tiers.every((tier) =>
    hasOfferForTier(state, tier.id),
  );
}

/** Create pending investor offers for every newly crossed user threshold. */
function evaluateFunding(state: GameState): void {
  for (const tier of BALANCE.funding.tiers) {
    if (state.users + EPSILON < tier.threshold) continue;
    if (hasOfferForTier(state, tier.id)) continue;
    state.fundingOffers.push({
      id: `offer-${state.nextId}`,
      tierId: tier.id,
      threshold: tier.threshold,
      amount: tier.amount,
      status: "pending",
      createdDay: state.day,
    });
    state.nextId += 1;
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
  const churnDis = getDisappointmentChurn(state);
  if (metrics.overloaded) {
    state.users = Math.max(
      0,
      state.users * (1 - BALANCE.users.overloadChurn) * (1 - churnDis),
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
  const churnDis = getDisappointmentChurn(state);
  const latencyChurn = metrics.overloaded ? BALANCE.users.overloadChurn : 0;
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
  const plusChurn = monthlyToDailyChurn(PLAN_ECONOMY.plusMonthlyChurn);
  state.plans.plusUsers = Math.max(
    0,
    state.plans.plusUsers * (1 - plusChurn) * (1 - latencyChurn) * (1 - churnDis),
  );

  if (flagshipScore + EPSILON >= PLAN_ECONOMY.proMinFlagshipScore) {
    state.plans.proUsers = move(state.plans.proUsers, targets.pro);
  }
  const proChurn = monthlyToDailyChurn(PLAN_ECONOMY.proMonthlyChurn);
  state.plans.proUsers = Math.max(
    0,
    state.plans.proUsers * (1 - proChurn) * (1 - latencyChurn) * (1 - churnDis),
  );

  if (isApiUnlocked(state, flagshipScore)) {
    state.plans.apiCustomers = move(
      state.plans.apiCustomers,
      targets.api,
      growthMult,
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
      ? PLAN_ECONOMY.api.reliabilityChurn
      : 0;
  state.plans.apiCustomers = Math.max(
    0,
    state.plans.apiCustomers *
      (1 - reliabilityChurn) *
      (1 - latencyChurn) *
      (1 - churnDis),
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
  const score = computeFinalScore(run, swing);
  const categoryScores = makeCategoryScores(score, state);
  const userCap = Math.round(getUserCap(score, market));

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

  for (const event of due) {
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
        if (offer && offer.status === "declined") {
          if (offer.expiresAt !== undefined && state.day >= offer.expiresAt) {
            offer.status = "expired";
            offer.expiresAt = undefined;
            pushNotice(state, "warn", "funding.expired");
          } else if (offer.expiresAt !== undefined) {
            enqueueEvent(state, {
              type: "funding_expire",
              day: offer.expiresAt,
              offerId: offer.id,
            });
          }
        }
        break;
      }
      case "funding_check": {
        evaluateFunding(state);
        if (!allFundingTiersOffered(state)) {
          enqueueEvent(state, { type: "funding_check", day: state.day + 1 });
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
    }
  }

  return { pausedByDecision };
}

/**
 * Advance the simulation by one game day. Pure: never mutates the input.
 * A pending decision or a game over freezes the simulation.
 */
export function tick(state: GameState): GameState {
  if (state.gameOver || state.activeRun?.pendingDecision) return state;

  const s = cloneState(state);
  s.day += 1;

  const metrics = getMetrics(s);

  // 1. Daily cash: fixed costs, serving compute cost, and plan revenue.
  s.cash = roundMoney(
    s.cash - metrics.dailyCost - metrics.dailyComputeCost + metrics.dailyRevenue,
  );

  // 2. Free users, then paid plan users.
  applyUserDay(s, metrics);
  applyPlanDay(s, metrics);

  // 3. Hype decay and the disappointment countdown.
  decayHype(s);
  if (s.disappointment.daysLeft > 0) {
    s.disappointment.daysLeft -= 1;
    if (s.disappointment.daysLeft === 0) s.disappointment.churn = 0;
  }

  // 4. Date-keyed events: decisions, funding, goal, announcements, rivals.
  const { pausedByDecision } = processEvents(s);

  // 5. Training progress for today.
  if (!pausedByDecision && s.activeRun && !s.activeRun.pendingDecision) {
    progressTraining(s, metrics.trainingSpeed);
  }

  // 6. Unlocks and peak stats.
  if (
    !s.plansUnlocked &&
    s.users + EPSILON >= PLAN_ECONOMY.plusUnlockUsers
  ) {
    s.plansUnlocked = true;
  }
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
        pushNotice(s, "bad", "loan.gameOver");
      }
    }
  } else {
    s.negativeDays = 0;
  }

  // 8. Tutorial pointer follows the new state.
  syncTutorial(s);

  return s;
}

