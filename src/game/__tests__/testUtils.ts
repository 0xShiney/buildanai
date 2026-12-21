import { getCity } from "../../data/cities";
import { getModelTier } from "../../data/models";
import {
  acceptAcquisition,
  acceptOffer,
  canUnlockResearch,
  createNewGameState,
  declineAcquisition,
  declineOffer,
  getUserCap,
  resolvePoach,
  resolveProspect,
  respondOpportunity,
  respondWorldEvent,
  skipTutorialStep,
  unlockResearchNode,
  type GameState,
  type ModelId,
  type ModelRecord,
  type ModelStatus,
  type PendingPoach,
  type PendingWorldEvent,
  type WorldEventChoice,
} from "../index";
import type { ResearchNodeId } from "../../data/research";

export interface InboxPolicy {
  funding?: "accept" | "decline";
  prospect?: "accept" | "decline";
  poach?: "match" | "release" | ((state: GameState, poach: PendingPoach) => boolean);
  worldEvent?: (state: GameState, event: PendingWorldEvent) => WorldEventChoice;
  acquisition?: "accept" | "decline";
  opportunity?: "accept" | "decline" | "auto";
  /** null = do not auto-unlock research. */
  research?: "spine" | "all" | null;
  /** Dismiss the new M5 tips so older tutorial assertions stay focused. */
  skipNewTips?: boolean;
}

const PARAM_SPINE: ResearchNodeId[] = [
  "p1",
  "p2",
  "p3",
  "p4",
  "p5",
  "p6",
  "p7",
  "p8",
];

const TECH_ORDER: ResearchNodeId[] = [
  "tokenization",
  "context32k",
  "syntheticFilter",
  "fastAttention",
  "context128k",
  "fp8",
  "powerCapping",
  "liquidCooling",
  "distillationEfficiency",
  "rlvr",
  "interconnect",
  "immersion",
  "moe",
  "frontierArchitecture",
  "customSilicon",
];

const NEW_TIPS = ["inboxMail", "worldInbox", "research", "firstRp", "dcMode"] as const;

/** Auto-unlock affordable research nodes in a sensible order. */
export function autoUnlockResearch(
  state: GameState,
  mode: "spine" | "all" | null,
): GameState {
  if (!mode) return state;
  let s = state;
  // "all" climbs to the Large tier first, then buys tech, then the long spine.
  const order =
    mode === "spine"
      ? PARAM_SPINE
      : ["p1", "p2", "p3", "p4", "p5", "p6", ...TECH_ORDER, "p7", "p8"];
  for (let guard = 0; guard < 60; guard += 1) {
    let unlockedAny = false;
    for (const id of order) {
      if (canUnlockResearch(s, id)) {
        s = unlockResearchNode(s, id);
        unlockedAny = true;
      }
    }
    if (!unlockedAny) break;
  }
  return s;
}

/** Resolve pending actionable inbox items the way a player would. */
export function pumpInbox(state: GameState, policy: InboxPolicy = {}): GameState {
  let s = state;
  const funding = policy.funding ?? "accept";
  for (const offer of [...s.fundingOffers]) {
    if (offer.status !== "pending") continue;
    s = funding === "accept" ? acceptOffer(s, offer.id) : declineOffer(s, offer.id);
  }
  if (s.pendingProspect) {
    s = resolveProspect(
      s,
      (policy.prospect ?? "accept") === "accept" ? "accept" : "decline",
      false,
    );
  }
  if (s.pendingPoach) {
    const pending = s.pendingPoach;
    const match =
      typeof policy.poach === "function"
        ? policy.poach(s, pending)
        : policy.poach === "match";
    s = resolvePoach(s, match);
  }
  if (s.world.pendingEvent) {
    const event = s.world.pendingEvent;
    const choice = policy.worldEvent
      ? policy.worldEvent(s, event)
      : ("rideOut" as WorldEventChoice);
    s = respondWorldEvent(s, choice);
  }
  if (s.pendingAcquisition) {
    s =
      (policy.acquisition ?? "decline") === "accept"
        ? acceptAcquisition(s)
        : declineAcquisition(s);
  }
  if (s.opportunity.active) {
    const mode = policy.opportunity ?? "auto";
    const accept = mode === "accept" || (mode === "auto" && s.cash > 20_000);
    s = respondOpportunity(s, accept);
  }
  s = autoUnlockResearch(s, policy.research ?? null);
  if (policy.skipNewTips !== false) {
    for (let guard = 0; guard < 10; guard += 1) {
      const active = s.tutorial.active;
      if (!active || !(NEW_TIPS as readonly string[]).includes(active)) break;
      s = skipTutorialStep(s);
    }
  }
  return s;
}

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
