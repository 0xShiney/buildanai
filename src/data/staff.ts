import type { StaffRoleId, StaffTraitId } from "../game/types";

export interface StaffRoleDef {
  id: StaffRoleId;
  /** Base salary in USD per game day. */
  salary: number;
  /** Effect per staff at quality 1.0, before trait multipliers. */
  effect: number;
  /** Cap on the summed effect. */
  cap: number;
}

/** Seven roles. Effect units are role-specific (share, points, °C, or count). */
export const STAFF_ROLES: readonly StaffRoleDef[] = [
  { id: "researcher", salary: 120, effect: 0.05, cap: 0.15 },
  { id: "mlEngineer", salary: 110, effect: 0.1, cap: 0.3 },
  { id: "dataEngineer", salary: 100, effect: 5, cap: 15 },
  { id: "infra", salary: 110, effect: 5, cap: 10 },
  { id: "sales", salary: 150, effect: 0.2, cap: 0.6 },
  { id: "marketing", salary: 130, effect: 0.1, cap: 0.3 },
  { id: "safety", salary: 120, effect: 0.3, cap: 0.9 },
];

export const STAFF_ROLE_IDS: readonly StaffRoleId[] = STAFF_ROLES.map(
  (role) => role.id,
);

export function getStaffRole(id: StaffRoleId): StaffRoleDef {
  return STAFF_ROLES.find((role) => role.id === id) ?? STAFF_ROLES[0];
}

export interface StaffTraitDef {
  id: StaffTraitId;
  /** Multiplier on the role effect. */
  effectFactor: number;
  /** Multiplier on the base salary. */
  salaryFactor: number;
}

export const STAFF_TRAITS: readonly StaffTraitDef[] = [
  { id: "poachable", effectFactor: 1.5, salaryFactor: 1.3 },
  { id: "benchmarkHacker", effectFactor: 1, salaryFactor: 1 },
  { id: "openSourceVeteran", effectFactor: 1, salaryFactor: 1 },
  { id: "coaster", effectFactor: 0.7, salaryFactor: 0.7 },
  { id: "nineNineSix", effectFactor: 1.3, salaryFactor: 1 },
];

export function getStaffTrait(id: StaffTraitId): StaffTraitDef {
  return STAFF_TRAITS.find((trait) => trait.id === id) ?? STAFF_TRAITS[0];
}

/** Numeric effects that are not a simple role multiplier. */
export const STAFF_ECONOMY = {
  teamCap: 8,
  recruitingFee: 500,
  refreshEveryDays: 7,
  candidatesPerRefresh: 4,
  /** Candidate quality range, shifted by city talent (1–5). */
  qualityBase: 0.75,
  qualityPerTalent: 0.05,
  qualitySpread: 0.25,
  qualityMin: 0.7,
  qualityMax: 1.35,
  /** Infra/SRE: each staff cools the HQ rack by this many °C. */
  infraCoolingC: 5,
  /** Infra/SRE: each staff cuts outage hours, up to two staff count. */
  infraOutageCap: 2,
  /** Safety: max safety staff counted for coverage and gap. */
  safetyCap: 3,
  /** 9-9-6 trait: extra rack temperature in °C per staff. */
  nineNineSixHeatC: 2,
  /** Traits that are picked when a candidate is generated. */
  maxTraits: 2,
  traitChance: 0.45,
  /** Hiring tutorial: cash must cover this many days of payroll. */
  tutorialPayrollDays: 90,
} as const;
