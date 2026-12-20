import type { GpuTierId } from "../game/types";

export interface GpuTier {
  id: GpuTierId;
  price: number;
  /** Compute units per game day. */
  compute: number;
  /** Power draw in kW while switched on. */
  kw: number;
  /** The PPA must be active before this tier can be bought. */
  requiresPpa?: boolean;
}

export const GPU_TIERS: readonly GpuTier[] = [
  { id: "t1", price: 1_500, compute: 1, kw: 0.35 },
  { id: "t2", price: 5_000, compute: 3.5, kw: 0.6 },
  { id: "t3", price: 12_000, compute: 9, kw: 0.8 },
  { id: "t4", price: 30_000, compute: 22, kw: 1.0 },
  { id: "t5", price: 80_000, compute: 60, kw: 1.0, requiresPpa: true },
];

export const GPU_TIER_IDS: readonly GpuTierId[] = GPU_TIERS.map(
  (tier) => tier.id,
);

export function getGpuTier(id: GpuTierId): GpuTier {
  return GPU_TIERS.find((tier) => tier.id === id) ?? GPU_TIERS[0];
}
