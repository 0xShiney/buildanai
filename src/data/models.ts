import type { ModelId } from "../game/types";

export interface ModelTier {
  id: ModelId;
  /** Training work in compute-days. */
  work: number;
  baseScore: number;
  inferenceWeight: number;
  /** Release this tier first to unlock the tier. */
  unlockAfter: ModelId | null;
}

export const MODEL_TIERS: readonly ModelTier[] = [
  { id: "nano", work: 30, baseScore: 25, inferenceWeight: 1, unlockAfter: null },
  { id: "small", work: 150, baseScore: 45, inferenceWeight: 3, unlockAfter: null },
  { id: "medium", work: 600, baseScore: 65, inferenceWeight: 8, unlockAfter: null },
  { id: "large", work: 1_500, baseScore: 80, inferenceWeight: 20, unlockAfter: null },
  { id: "frontier", work: 3_000, baseScore: 92, inferenceWeight: 45, unlockAfter: null },
];

export const MODEL_IDS: readonly ModelId[] = [
  "nano",
  "small",
  "medium",
  "large",
  "frontier",
];

export function getModelTier(id: ModelId): ModelTier {
  return MODEL_TIERS.find((tier) => tier.id === id) ?? MODEL_TIERS[0];
}
