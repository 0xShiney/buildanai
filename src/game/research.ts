import { BALANCE } from "../data/balance";
import {
  getTierResearchNode,
  RESEARCH,
  RESEARCH_NODES,
  type ResearchNodeDef,
  type ResearchNodeId,
} from "../data/research";
import type {
  CoolingId,
  DatasetId,
  GameState,
  ModelId,
  RackState,
} from "./types";

/**
 * Pure research helpers. No state cloning here, so these functions can be used
 * by the derived metrics without import cycles.
 */

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function hasResearch(state: GameState, id: string): boolean {
  return state.research.unlocked.includes(id as ResearchNodeId);
}

/** Highest unlocked parameter node. */
export function getCurrentParamNode(state: GameState): ResearchNodeDef {
  let best = RESEARCH_NODES[0];
  for (const node of RESEARCH_NODES) {
    if (node.branch !== "parameters") continue;
    if (!state.research.unlocked.includes(node.id)) continue;
    if ((node.params ?? 0) >= (best.params ?? 0)) best = node;
  }
  return best;
}

export function getCurrentParams(state: GameState): number {
  return getCurrentParamNode(state).params ?? RESEARCH.paramsBase;
}

/** score multiplier from parameters: 0.8 at 100k up to 1.033 at 1T. */
export function getParamsMultiplier(state: GameState): number {
  const ratio = Math.max(1, getCurrentParams(state) / RESEARCH.paramsBase);
  const value =
    RESEARCH.paramsMultiplierMin +
    RESEARCH.paramsBonus * (Math.log10(ratio) / RESEARCH.paramsLogDivisor);
  return clamp(value, RESEARCH.paramsMultiplierMin, RESEARCH.paramsMultiplierMax);
}

export function getTechScoreBonus(state: GameState): number {
  return hasResearch(state, "tokenization") ? RESEARCH.tokenizationScore : 0;
}

export function getTrainingSpeedResearchMult(state: GameState): number {
  return (
    1 + (hasResearch(state, "fastAttention") ? RESEARCH.fastAttentionSpeed : 0)
  );
}

export function getApiCustomerMult(state: GameState): number {
  return (
    1 + (hasResearch(state, "context32k") ? RESEARCH.context32kApiCustomers : 0)
  );
}

export function getEnterpriseValueMult(state: GameState): number {
  return (
    1 +
    (hasResearch(state, "context128k")
      ? RESEARCH.context128kEnterpriseValue
      : 0)
  );
}

export function getInferenceWeightFactor(state: GameState): number {
  return hasResearch(state, "fp8") ? RESEARCH.fp8WeightFactor : 1;
}

export function getSyntheticQualityBonus(
  state: GameState,
  datasetId: DatasetId,
): number {
  return datasetId === "synthetic" && hasResearch(state, "syntheticFilter")
    ? RESEARCH.syntheticQualityBonus
    : 0;
}

export function getReasoningBonus(state: GameState): number {
  return hasResearch(state, "rlvr") ? RESEARCH.rlvrReasoningBonus : 0;
}

export function getDistillWorkFraction(state: GameState): number {
  return hasResearch(state, "distillationEfficiency")
    ? RESEARCH.distillWorkFraction
    : BALANCE.distillation.workFraction;
}

/** Cooling coefficient k including Liquid Cooling and Immersion research. */
export function getCoolingKFor(state: GameState, cooling: CoolingId): number {
  let k: number =
    cooling === "crac" ? BALANCE.cooling.cracK : BALANCE.cooling.fanK;
  if (cooling === "crac") {
    if (hasResearch(state, "liquidCooling")) k = RESEARCH.liquidCoolingK;
    if (hasResearch(state, "immersion")) k = RESEARCH.immersionCoolingK;
  }
  return k;
}

/** Power capping: every GPU draws 15% less kW. */
export function getPowerKwFactor(state: GameState): number {
  return hasResearch(state, "powerCapping") ? RESEARCH.powerCappingFactor : 1;
}

/** Immersion PUE multiplier on the power bill. */
export function getPueFactor(state: GameState): number {
  return hasResearch(state, "immersion") ? RESEARCH.immersionPue : 1;
}

/** Network efficiency drops above the GPU threshold until Interconnect. */
export function getNetworkEfficiency(state: GameState, rack: RackState): number {
  const enabled = rack.gpus.filter((gpu) => gpu.enabled).length;
  if (enabled <= RESEARCH.interconnectGpuThreshold) return 1;
  return hasResearch(state, "interconnect") ? 1 : RESEARCH.interconnectPenalty;
}

export function isModelTierUnlocked(state: GameState, tierId: ModelId): boolean {
  const nodeId = getTierResearchNode(tierId);
  if (!nodeId) return true;
  return state.research.unlocked.includes(nodeId);
}

/** Researchers give +1 RP/day each; a university deal adds +0.5 RP/day. */
export function getResearchRpPerDay(state: GameState): number {
  const researchers = state.staff.filter(
    (member) => member.role === "researcher",
  ).length;
  const university =
    state.research.universityDays > 0 ? RESEARCH.rpUniversityPerDay : 0;
  return (
    researchers * RESEARCH.rpPerResearcherPerDay + university
  );
}

export function isResearchPanelUnlocked(state: GameState): boolean {
  return state.stats.totalTrained > 0;
}

export type ResearchNodeState = "done" | "available" | "unaffordable" | "locked";

export function getResearchNodeState(
  state: GameState,
  id: string,
): ResearchNodeState {
  if (state.research.unlocked.includes(id as ResearchNodeId)) return "done";
  const node = RESEARCH_NODES.find((item) => item.id === id);
  if (!node) return "locked";
  if (node.requires.some((req) => !state.research.unlocked.includes(req))) {
    return "locked";
  }
  if (node.requiresPpa && state.ppaStatus !== "active") return "locked";
  if (state.research.rp + 1e-9 < node.cost) return "unaffordable";
  return "available";
}

export function canUnlockResearch(state: GameState, id: string): boolean {
  const node = RESEARCH_NODES.find((item) => item.id === id);
  if (!node || node.start) return false;
  return getResearchNodeState(state, id) === "available";
}
