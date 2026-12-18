import { BALANCE } from "../data/balance";
import { PLAN_ECONOMY } from "../data/plans";
import { TUTORIAL_STEPS, getTutorialStep } from "../data/tutorial";
import { getMetrics } from "./derived";
import { getPlanEconomy } from "./economy";
import { EPSILON } from "./rng";
import { getLiveModel } from "./serving";
import type { GameState, TutorialStepId } from "./types";

/** Persistent problem tips clear themselves once the problem is fixed. */
function stepConditionHolds(state: GameState, step: TutorialStepId): boolean {
  const metrics = getMetrics(state);
  switch (step) {
    case "breaker":
      return state.rack.breakerTripped;
    case "overheat":
      return metrics.temperatureC > 80 + EPSILON;
    case "overload":
      return metrics.overloaded;
    case "runway":
      return Number.isFinite(metrics.runwayDays) && metrics.runwayDays < 30;
    default:
      return true;
  }
}

/** One-shot tips stay until the player skips or completes them. */
function onceTriggerMet(state: GameState, step: TutorialStepId): boolean {
  switch (step) {
    case "plus":
      return state.plansUnlocked;
    case "pro":
      return (
        Math.max(state.stats.peakUsers, state.users) + EPSILON >=
        PLAN_ECONOMY.proUnlockUsers
      );
    case "api": {
      const flagship = getLiveModel(state);
      return (
        Boolean(flagship) &&
        (flagship?.score ?? 0) + EPSILON >= PLAN_ECONOMY.api.minScore &&
        state.hype + EPSILON >= PLAN_ECONOMY.api.minHype
      );
    }
    case "contention": {
      const metrics = getMetrics(state);
      return (
        metrics.isTraining &&
        Boolean(metrics.liveModel) &&
        (metrics.utilization > BALANCE.split.tutorialLoadThreshold + EPSILON ||
          metrics.overloaded)
      );
    }
    case "momentum":
      return state.stats.releases > 0;
    case "distill": {
      if (!getLiveModel(state)) return false;
      const economy = getPlanEconomy(state);
      return (
        economy.totalRevenue > EPSILON &&
        economy.servingCostRatio >
          BALANCE.distillation.tutorialServingCostRatio + EPSILON
      );
    }
    default:
      return false;
  }
}

function isStepEligible(state: GameState, step: TutorialStepId): boolean {
  const def = getTutorialStep(step);
  if (def.condition === "once") return onceTriggerMet(state, step);
  if (def.condition === "condition") return stepConditionHolds(state, step);

  switch (step) {
    case "install":
      return true;
    case "data":
      return state.stats.installs > 0;
    case "train":
      return state.ownedDatasets.length > 0;
    case "release":
      return state.models.some((model) => model.status === "trained");
    default:
      return false;
  }
}

/**
 * Recompute the tutorial pointer from the current state. Condition steps clear
 * themselves once their condition is fixed. Skipped/completed steps stay done.
 * Mutates the draft state, so callers clone first.
 */
export function syncTutorial(state: GameState): void {
  if (state.tutorial.disabled) {
    state.tutorial.active = null;
    return;
  }

  const completed = new Set<TutorialStepId>(state.tutorial.completed);
  const active = state.tutorial.active;

  if (active) {
    const def = getTutorialStep(active);
    if (def.condition === "condition" && !stepConditionHolds(state, active)) {
      completed.add(active);
    }
  }

  state.tutorial.completed = TUTORIAL_STEPS.map((step) => step.id).filter(
    (id) => completed.has(id),
  );

  let best: TutorialStepId | null = null;
  let bestPriority = Number.NEGATIVE_INFINITY;
  for (const def of TUTORIAL_STEPS) {
    if (completed.has(def.id)) continue;
    if (!isStepEligible(state, def.id)) continue;
    if (def.priority > bestPriority) {
      best = def.id;
      bestPriority = def.priority;
    }
  }
  state.tutorial.active = best;
}

/** Mark a step done (for example after the player installs a GPU). */
export function completeTutorialStep(
  state: GameState,
  step: TutorialStepId,
): void {
  if (!state.tutorial.completed.includes(step)) {
    state.tutorial.completed.push(step);
  }
  if (state.tutorial.active === step) {
    state.tutorial.active = null;
  }
  syncTutorial(state);
}
