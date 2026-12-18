import { BALANCE } from "../data/balance";
import type { GameState, ModelRecord } from "./types";

/** The flagship: the latest released model. Plus, Pro, and API use it. */
export function getLiveModel(state: GameState): ModelRecord | undefined {
  return state.models.find((model) => model.status === "live");
}

export function isReleasedModel(model: ModelRecord): boolean {
  return (
    model.status === "live" ||
    model.status === "retired" ||
    model.status === "mini"
  );
}

function isServingFreeCandidate(model: ModelRecord): boolean {
  return isReleasedModel(model) && !model.deprecated;
}

/** Auto pick: the best mini distilled from the flagship, else the flagship. */
export function getAutoFreeServingModel(
  state: GameState,
): ModelRecord | undefined {
  const flagship = getLiveModel(state);
  if (!flagship) return undefined;
  const minis = state.models.filter(
    (model) =>
      model.status === "mini" &&
      !model.deprecated &&
      model.distilledFrom === flagship.id,
  );
  if (minis.length > 0) {
    return [...minis].sort((a, b) => b.score - a.score)[0];
  }
  return flagship;
}

/** The model that currently serves Free. */
export function getFreeServingModel(state: GameState): ModelRecord | undefined {
  if (state.freeServingModelId) {
    const explicit = state.models.find(
      (model) =>
        model.id === state.freeServingModelId &&
        isServingFreeCandidate(model),
    );
    if (explicit) return explicit;
  }
  return getAutoFreeServingModel(state);
}

export function getServingModelIds(state: GameState): Set<string> {
  const ids = new Set<string>();
  const flagship = getLiveModel(state);
  if (flagship) ids.add(flagship.id);
  const free = getFreeServingModel(state);
  if (free) ids.add(free.id);
  return ids;
}

/** Non-deprecated released models that do not serve any plan. */
export function getIdleModels(state: GameState): ModelRecord[] {
  const serving = getServingModelIds(state);
  return state.models.filter(
    (model) =>
      !model.deprecated && isReleasedModel(model) && !serving.has(model.id),
  );
}

/** Compute units per day lost to old models sitting on the rack. */
export function getComputeDrain(state: GameState): number {
  return getIdleModels(state).length * BALANCE.distillation.idleDrainPerModel;
}

/** Best revealed score, used for the leaderboard. */
export function getPlayerScore(state: GameState, overrideScore = 0): number {
  let best = overrideScore;
  for (const model of state.models) {
    if (model.revealed) best = Math.max(best, model.score);
  }
  return best;
}
