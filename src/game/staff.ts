import { getCity } from "../data/cities";
import {
  STAFF_ECONOMY,
  STAFF_ROLE_IDS,
  STAFF_TRAITS,
  getStaffRole,
  getStaffTrait,
} from "../data/staff";
import { nextInt, nextRandom } from "./rng";
import type {
  GameState,
  StaffCandidate,
  StaffMember,
  StaffRoleId,
  StaffTraitId,
} from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Effect of one staff member before the role cap. */
export function getStaffMemberEffect(member: StaffCandidate & { effectMultiplier?: number }): number {
  const role = getStaffRole(member.role);
  const traitFactor = member.traits.reduce(
    (product, trait) => product * getStaffTrait(trait).effectFactor,
    1,
  );
  return role.effect * traitFactor * (member.effectMultiplier ?? 1);
}

/** Summed, capped effect for one role. */
export function getRoleEffect(state: GameState, roleId: StaffRoleId): number {
  const def = getStaffRole(roleId);
  let total = 0;
  for (const member of state.staff) {
    if (member.role !== roleId) continue;
    total += getStaffMemberEffect(member);
  }
  return Math.min(def.cap, total);
}

export function getStaffCount(state: GameState, roleId: StaffRoleId): number {
  return state.staff.filter((member) => member.role === roleId).length;
}

export function getPayroll(state: GameState): number {
  return state.staff.reduce((sum, member) => sum + member.salary, 0);
}

/** Lowest candidate salary, used as the hiring tutorial payroll reference. */
export function getCheapestCandidateSalary(state: GameState): number {
  if (state.candidates.length === 0) return 0;
  return Math.min(...state.candidates.map((candidate) => candidate.salary));
}

/** Payroll the hiring tutorial checks: current payroll, or the cheapest hire. */
export function getHiringPayrollReference(state: GameState): number {
  if (state.staff.length > 0) return getPayroll(state);
  return getCheapestCandidateSalary(state);
}

export function getResearcherBonus(state: GameState): number {
  return getRoleEffect(state, "researcher");
}

export function getMlSpeedBonus(state: GameState): number {
  return getRoleEffect(state, "mlEngineer");
}

export function getDataQualityBonus(state: GameState): number {
  return getRoleEffect(state, "dataEngineer");
}

/** Infra staff cool the HQ rack (capped at two staff by the role cap). */
export function getInfraCoolingC(state: GameState): number {
  return getRoleEffect(state, "infra");
}

export function getInfraCount(state: GameState): number {
  return Math.min(STAFF_ECONOMY.infraOutageCap, getStaffCount(state, "infra"));
}

export function getSalesBonus(state: GameState): number {
  return getRoleEffect(state, "sales");
}

export function getMarketingBonus(state: GameState): number {
  return getRoleEffect(state, "marketing");
}

/** Safety staff count used for coverage and gap (cap 3). */
export function getSafetyStaffCount(state: GameState): number {
  return Math.min(STAFF_ECONOMY.safetyCap, getStaffCount(state, "safety"));
}

/** Safety staffing share: safety staff / cap. */
export function getSafetyCoverage(state: GameState): number {
  return getSafetyStaffCount(state) / STAFF_ECONOMY.safetyCap;
}

/** Each point of temperature added by 9-9-6 staff. */
export function getStaffHeatC(state: GameState): number {
  return state.staff.filter((member) => member.traits.includes("nineNineSix"))
    .length * STAFF_ECONOMY.nineNineSixHeatC;
}

export function getBenchmarkHackerCount(state: GameState): number {
  return state.staff.filter((member) =>
    member.traits.includes("benchmarkHacker"),
  ).length;
}

function salaryFor(roleId: StaffRoleId, quality: number, traits: StaffTraitId[]): number {
  const role = getStaffRole(roleId);
  const traitFactor = traits.reduce(
    (product, trait) => product * getStaffTrait(trait).salaryFactor,
    1,
  );
  return Math.round(role.salary * quality * traitFactor);
}

/** Build a candidate from the state RNG. Mutates the draft state's RNG counter. */
export function rollCandidate(state: GameState, roleId: StaffRoleId): StaffCandidate {
  const city = getCity(state.company.cityId);
  const rawQuality =
    STAFF_ECONOMY.qualityBase +
    city.talent * STAFF_ECONOMY.qualityPerTalent +
    nextRandom(state) * STAFF_ECONOMY.qualitySpread;
  const quality = clamp(
    Math.round(rawQuality * 100) / 100,
    STAFF_ECONOMY.qualityMin,
    STAFF_ECONOMY.qualityMax,
  );

  const traits: StaffTraitId[] = [];
  const pool =
    state.staff.length === 0
      ? [...STAFF_TRAITS]
      : [...STAFF_TRAITS].sort(
          (a, b) => (a.id === "benchmarkHacker" ? 1 : 0) - (b.id === "benchmarkHacker" ? 1 : 0),
        );
  for (const trait of pool) {
    if (traits.length >= STAFF_ECONOMY.maxTraits) break;
    if (nextRandom(state) < STAFF_ECONOMY.traitChance) traits.push(trait.id);
  }

  const candidate: StaffCandidate = {
    id: `cand-${state.nextId}`,
    role: roleId,
    quality,
    traits,
    salary: salaryFor(roleId, quality, traits),
  };
  state.nextId += 1;
  return candidate;
}

/** Replace the candidate pool with a fresh seeded set. Mutates the draft. */
export function refreshCandidates(state: GameState): void {
  const start = nextInt(state, 0, STAFF_ROLE_IDS.length - 1);
  const next: StaffCandidate[] = [];
  for (let i = 0; i < STAFF_ECONOMY.candidatesPerRefresh; i += 1) {
    const roleId = STAFF_ROLE_IDS[(start + i) % STAFF_ROLE_IDS.length];
    next.push(rollCandidate(state, roleId));
  }
  state.candidates = next;
}

/** Initial candidate pool for a new game or a migrated save. */
export function generateInitialCandidates(state: GameState): void {
  refreshCandidates(state);
}

/** Daily salary cost for one candidate/role before traits. */
export function getBaseSalary(roleId: StaffRoleId): number {
  return getStaffRole(roleId).salary;
}

export type { StaffMember };
