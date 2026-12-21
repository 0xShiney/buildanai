import type { ContinentId } from "./continents";

/** Hub city for each region's data center. The home region uses the HQ city. */
export const REGION_HUBS: Record<ContinentId, string> = {
  asia: "singapura",
  "north-america": "san-francisco",
  europe: "london",
  "south-america": "sao-paulo",
  africa: "nairobi",
  "middle-east": "dubai",
  oceania: "sydney",
};

export const REGION_ECONOMY = {
  /** One-time data center build cost: base + one rack. */
  dcBaseCost: 20_000,
  dcRackCost: 5_000,
  /** Users weighted home share. The rest is split by region market. */
  homeShare: 0.6,
  awayShare: 0.4,
  /** Latency multiplier for users in regions without a local data center. */
  noDcLatencyMultiplier: 2,
  /** Extra latency when rented cloud serves inference. */
  cloudLatencyPenalty: 0.1,
  /** A region needs at least this many users before it can show as red. */
  redMinUsers: 25,
  /** Consecutive red days that trigger the region tutorial tip. */
  tutorialRedDays: 5,
  /** Growth bonus per share in a region with a local, non-red DC. */
  dcGrowthBonus: 0.5,
  /** Share of a region's growth lost while a rival has a DC there and you do not. */
  rivalDcGrowthPenalty: 0.3,
  /** Built DC rack: four T2 cards, upgraded power, CRAC, six slots. */
  dcRack: {
    gpuTier: "t2" as const,
    gpuCount: 4,
    slots: 6,
    powerCapacityKW: 4,
    upgradedPowerCapacityKW: 8,
    cooling: "crac" as const,
  },
} as const;

export function getDataCenterCost(): number {
  return REGION_ECONOMY.dcBaseCost + REGION_ECONOMY.dcRackCost;
}
