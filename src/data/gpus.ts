import type { GpuTierId } from "../game/types";

export interface GpuTier {
  id: GpuTierId;
  price: number;
  /** Compute units per game day. */
  compute: number;
  /** Power draw in kW while switched on. */
  kw: number;
}

export const GPU_TIERS: readonly GpuTier[] = [
  { id: "t1", price: 1_500, compute: 1, kw: 0.35 },
  { id: "t2", price: 5_000, compute: 3.5, kw: 0.6 },
];

export const GPU_TIER_IDS: readonly GpuTierId[] = ["t1", "t2"];

export function getGpuTier(id: GpuTierId): GpuTier {
  return GPU_TIERS.find((tier) => tier.id === id) ?? GPU_TIERS[0];
}
