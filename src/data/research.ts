import type { CoolingId, ModelId } from "../game/types";

/**
 * Milestone 5 research tree. The player starts at 100k parameters and spends
 * Research Points (RP) to climb to frontier architecture.
 * All numbers live here.
 */

export type ResearchBranch = "parameters" | "model" | "infrastructure";

export type ResearchNodeId =
  | "p0"
  | "p1"
  | "p2"
  | "p3"
  | "p4"
  | "p5"
  | "p6"
  | "p7"
  | "p8"
  | "tokenization"
  | "fastAttention"
  | "context32k"
  | "context128k"
  | "fp8"
  | "syntheticFilter"
  | "rlvr"
  | "distillationEfficiency"
  | "moe"
  | "frontierArchitecture"
  | "liquidCooling"
  | "immersion"
  | "interconnect"
  | "powerCapping"
  | "customSilicon";

export interface ResearchNodeDef {
  id: ResearchNodeId;
  branch: ResearchBranch;
  /** RP cost. 0 for the starting node. */
  cost: number;
  /** Nodes that must be unlocked first. */
  requires: ResearchNodeId[];
  /** The node only becomes available while the nuclear PPA is active. */
  requiresPpa?: boolean;
  /** Starting node: always owned. */
  start?: boolean;
  /** Parameter count for the parameters branch. */
  params?: number;
  /** Model tier unlocked by this node. */
  unlocksTier?: ModelId;
}

export const RESEARCH: {
  rpPerWork: number;
  rpPerResearcherPerDay: number;
  rpTopThree: number;
  rpRedTeam: number;
  rpUniversityPerDay: number;
  rpUniversityDays: number;
  tokenizationScore: number;
  fastAttentionSpeed: number;
  context32kApiCustomers: number;
  context128kEnterpriseValue: number;
  fp8WeightFactor: number;
  syntheticQualityBonus: number;
  rlvrReasoningBonus: number;
  distillWorkFraction: number;
  liquidCoolingK: number;
  immersionCoolingK: number;
  immersionPue: number;
  interconnectGpuThreshold: number;
  interconnectPenalty: number;
  powerCappingFactor: number;
  paramsBase: number;
  /** score × (paramsBase + paramsPerLog × log10(params / paramsBase) / paramsLogDivisor) */
  paramsBonus: number;
  paramsLogDivisor: number;
  paramsMultiplierMin: number;
  paramsMultiplierMax: number;
} = {
  rpPerWork: 5,
  rpPerResearcherPerDay: 1,
  rpTopThree: 20,
  rpRedTeam: 10,
  rpUniversityPerDay: 0.5,
  rpUniversityDays: 60,
  tokenizationScore: 3,
  fastAttentionSpeed: 0.1,
  context32kApiCustomers: 0.2,
  context128kEnterpriseValue: 0.15,
  fp8WeightFactor: 0.8,
  syntheticQualityBonus: 15,
  rlvrReasoningBonus: 5,
  distillWorkFraction: 0.06,
  liquidCoolingK: 12,
  immersionCoolingK: 8,
  immersionPue: 1.1,
  interconnectGpuThreshold: 4,
  interconnectPenalty: 0.8,
  powerCappingFactor: 0.85,
  paramsBase: 100_000,
  paramsBonus: 0.2,
  paramsLogDivisor: 6,
  paramsMultiplierMin: 0.8,
  paramsMultiplierMax: 1.2,
};

export const RESEARCH_NODES: readonly ResearchNodeDef[] = [
  // Branch 1 — Parameters (the spine)
  { id: "p0", branch: "parameters", cost: 0, requires: [], start: true, params: 100_000, unlocksTier: "nano" },
  { id: "p1", branch: "parameters", cost: 10, requires: ["p0"], params: 350_000 },
  { id: "p2", branch: "parameters", cost: 25, requires: ["p1"], params: 1_000_000 },
  { id: "p3", branch: "parameters", cost: 60, requires: ["p2"], params: 10_000_000, unlocksTier: "small" },
  { id: "p4", branch: "parameters", cost: 150, requires: ["p3"], params: 100_000_000 },
  { id: "p5", branch: "parameters", cost: 400, requires: ["p4"], params: 1_000_000_000, unlocksTier: "medium" },
  { id: "p6", branch: "parameters", cost: 1_000, requires: ["p5"], params: 10_000_000_000, unlocksTier: "large" },
  { id: "p7", branch: "parameters", cost: 2_500, requires: ["p6"], params: 100_000_000_000 },
  {
    id: "p8",
    branch: "parameters",
    cost: 6_000,
    requires: ["p7", "frontierArchitecture"],
    params: 1_000_000_000_000,
    unlocksTier: "frontier",
  },

  // Branch 2 — Model tech
  { id: "tokenization", branch: "model", cost: 15, requires: [] },
  { id: "fastAttention", branch: "model", cost: 30, requires: ["tokenization"] },
  { id: "context32k", branch: "model", cost: 50, requires: [] },
  { id: "context128k", branch: "model", cost: 120, requires: ["context32k"] },
  { id: "fp8", branch: "model", cost: 80, requires: [] },
  { id: "syntheticFilter", branch: "model", cost: 60, requires: [] },
  { id: "rlvr", branch: "model", cost: 150, requires: ["fastAttention"] },
  { id: "distillationEfficiency", branch: "model", cost: 100, requires: [] },
  { id: "moe", branch: "model", cost: 400, requires: ["rlvr"] },
  {
    id: "frontierArchitecture",
    branch: "model",
    cost: 1_200,
    requires: ["moe", "p7"],
  },

  // Branch 3 — Infrastructure tech
  { id: "liquidCooling", branch: "infrastructure", cost: 120, requires: [] },
  { id: "immersion", branch: "infrastructure", cost: 300, requires: ["liquidCooling"] },
  { id: "interconnect", branch: "infrastructure", cost: 150, requires: [] },
  { id: "powerCapping", branch: "infrastructure", cost: 100, requires: [] },
  {
    id: "customSilicon",
    branch: "infrastructure",
    cost: 600,
    requires: [],
    requiresPpa: true,
  },
];

export const RESEARCH_NODE_IDS: readonly ResearchNodeId[] = RESEARCH_NODES.map(
  (node) => node.id,
);

export const RESEARCH_BRANCHES: readonly ResearchBranch[] = [
  "parameters",
  "model",
  "infrastructure",
];

export function getResearchNode(id: ResearchNodeId): ResearchNodeDef {
  return RESEARCH_NODES.find((node) => node.id === id) ?? RESEARCH_NODES[0];
}

export function getResearchNodesByBranch(
  branch: ResearchBranch,
): ResearchNodeDef[] {
  return RESEARCH_NODES.filter((node) => node.branch === branch);
}

/** The parameter node that unlocks a model tier, if any. */
export function getTierResearchNode(tierId: ModelId): ResearchNodeId | undefined {
  return RESEARCH_NODES.find((node) => node.unlocksTier === tierId)?.id;
}

export const COOLING_IDS: readonly CoolingId[] = ["fan", "crac"];
