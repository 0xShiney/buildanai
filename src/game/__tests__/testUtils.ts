import { getCity } from "../../data/cities";
import { getModelTier } from "../../data/models";
import {
  createNewGameState,
  getUserCap,
  type GameState,
  type ModelId,
  type ModelRecord,
  type ModelStatus,
} from "../index";

export function makeGame(seed = 42, cityId = "jakarta"): GameState {
  return createNewGameState({
    name: "Test Labs",
    logo: { shape: "square", icon: "cpu", color: "#FF6B35" },
    cityId,
    seed,
  });
}

export function fork(state: GameState): GameState {
  return structuredClone(state);
}

/** Mark the four guided steps done so only condition tips can trigger. */
export function withBasicTutorialDone(state: GameState): GameState {
  const s = fork(state);
  s.tutorial = {
    active: null,
    completed: ["install", "data", "train", "release"],
    disabled: false,
  };
  return s;
}

let modelSequence = 0;

export function makeModelRecord(
  state: GameState,
  tierId: ModelId,
  status: ModelStatus,
  options: {
    score?: number;
    revealed?: boolean;
    userCap?: number;
    id?: string;
    inferenceWeight?: number;
    distilledFrom?: string;
    deprecated?: boolean;
    servedFree?: boolean;
    gapBase?: number;
    gap?: number;
    safetyShare?: number;
    redTeamDone?: boolean;
    trueCapabilityRevealed?: boolean;
  } = {},
): ModelRecord {
  const tier = getModelTier(tierId);
  const score = options.score ?? 25;
  modelSequence += 1;
  return {
    id: options.id ?? `model-test-${modelSequence}`,
    tierId,
    datasetId: "web",
    score,
    categoryScores: { chat: score, code: score, reasoning: score },
    inferenceWeight: options.inferenceWeight ?? tier.inferenceWeight,
    userCap:
      options.userCap ?? Math.round(getUserCap(score, getCity(state.company.cityId).market)),
    status,
    revealed: options.revealed ?? true,
    createdDay: state.day,
    ...(options.distilledFrom ? { distilledFrom: options.distilledFrom } : {}),
    ...(options.deprecated ? { deprecated: true } : {}),
    ...(options.servedFree !== undefined ? { servedFree: options.servedFree } : {}),
    ...(options.gapBase !== undefined ? { gapBase: options.gapBase } : {}),
    ...(options.gap !== undefined ? { gap: options.gap } : {}),
    ...(options.safetyShare !== undefined ? { safetyShare: options.safetyShare } : {}),
    ...(options.redTeamDone !== undefined ? { redTeamDone: options.redTeamDone } : {}),
    ...(options.trueCapabilityRevealed !== undefined
      ? { trueCapabilityRevealed: options.trueCapabilityRevealed }
      : {}),
  };
}

export function addModel(state: GameState, model: ModelRecord): GameState {
  const s = fork(state);
  s.models.push(model);
  s.nextId += 1;
  return s;
}
