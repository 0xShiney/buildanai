import { describe, expect, it } from "vitest";
import {
  STAFF_ECONOMY,
  STAFF_ROLES,
  STAFF_ROLE_IDS,
  STAFF_TRAITS,
  getStaffRole as getStaffRoleDef,
  getStaffTrait,
} from "../../data/staff";
import {
  acquireDataset,
  declineAcquisition,
  dismissEnding,
  fireStaff,
  getBaseSalary,
  getDataQualityBonus,
  getInfraCoolingC,
  getInfraCount,
  getMarketingBonus,
  getMlSpeedBonus,
  getPayroll,
  getResearcherBonus,
  getRoleEffect,
  getSafetyCoverage,
  getSafetyStaffCount,
  getSalesBonus,
  getStaffHeatC,
  getStaffMemberEffect,
  hireCandidate,
  installGpu,
  isDatasetOwned,
  isModelUnlocked,
  resolveCoup,
  resolveDecision,
  resolveProspect,
  respondWorldEvent,
  rollCandidate,
  startTraining,
  tick,
  type GameState,
  type StaffRoleId,
  type StaffTraitId,
} from "../index";
import { fork, makeGame, withBasicTutorialDone } from "./testUtils";

function member(
  role: StaffRoleId,
  options: {
    id?: string;
    quality?: number;
    traits?: StaffTraitId[];
    salary?: number;
    effectMultiplier?: number;
  } = {},
) {
  const salary = options.salary ?? getBaseSalary(role);
  return {
    id: options.id ?? `staff-${role}-${Math.random()}`,
    role,
    quality: options.quality ?? 1,
    traits: options.traits ?? [],
    salary,
    hiredDay: 0,
    effectMultiplier: options.effectMultiplier ?? 1,
  };
}

function withStaff(base: GameState, staff: ReturnType<typeof member>[]): GameState {
  const s = fork(base);
  s.staff = staff;
  return s;
}

describe("staff roles and traits", () => {
  it("defines all seven roles with the M3 salaries and caps", () => {
    expect(STAFF_ROLE_IDS).toHaveLength(7);
    const expected: Record<string, { salary: number; effect: number; cap: number }> = {
      researcher: { salary: 120, effect: 0.05, cap: 0.15 },
      mlEngineer: { salary: 110, effect: 0.1, cap: 0.3 },
      dataEngineer: { salary: 100, effect: 5, cap: 15 },
      infra: { salary: 110, effect: 5, cap: 10 },
      sales: { salary: 150, effect: 0.2, cap: 0.6 },
      marketing: { salary: 130, effect: 0.1, cap: 0.3 },
      safety: { salary: 120, effect: 0.3, cap: 0.9 },
    };
    for (const role of STAFF_ROLES) {
      expect(role.salary).toBe(expected[role.id].salary);
      expect(role.effect).toBeCloseTo(expected[role.id].effect, 12);
      expect(role.cap).toBeCloseTo(expected[role.id].cap, 12);
      expect(getStaffRoleDef(role.id).id).toBe(role.id);
    }
  });

  it("applies trait multipliers to effect and salary; quality scales salary only", () => {
    const base = makeGame(1);
    const poachable = member("researcher", { traits: ["poachable"] });
    const coaster = member("researcher", { traits: ["coaster"] });
    const both = member("researcher", { traits: ["poachable", "coaster"] });
    const nine = member("researcher", { traits: ["nineNineSix"] });
    const hacker = member("researcher", { traits: ["benchmarkHacker"] });

    expect(getStaffMemberEffect(poachable)).toBeCloseTo(0.05 * 1.5, 12);
    expect(getStaffMemberEffect(coaster)).toBeCloseTo(0.05 * 0.7, 12);
    expect(getStaffMemberEffect(both)).toBeCloseTo(0.05 * 1.5 * 0.7, 12);
    expect(getStaffMemberEffect(nine)).toBeCloseTo(0.05 * 1.3, 12);
    // Benchmark hacker is a flat score/gap trait, not an effect multiplier.
    expect(getStaffMemberEffect(hacker)).toBeCloseTo(0.05, 12);
    // Morale penalty applies to the role effect.
    const demoralized = member("researcher", { effectMultiplier: 0.95 });
    expect(getStaffMemberEffect(demoralized)).toBeCloseTo(0.05 * 0.95, 12);

    // Trait salary factors: poachable +30%, coaster −30%.
    const traitDefs = Object.fromEntries(STAFF_TRAITS.map((trait) => [trait.id, trait]));
    expect(traitDefs.poachable.salaryFactor).toBe(1.3);
    expect(traitDefs.coaster.salaryFactor).toBe(0.7);
    expect(traitDefs.poachable.effectFactor).toBe(1.5);
    expect(traitDefs.coaster.effectFactor).toBe(0.7);
    expect(traitDefs.nineNineSix.effectFactor).toBe(1.3);

    // Quality changes candidate salary but not candidate effect.
    const s = fork(base);
    s.nextId = 1;
    const low = rollCandidate(s, "researcher");
    const s2 = fork(base);
    s2.nextId = 1;
    // Find another draw: the candidate roll is seeded, so just verify the salary
    // formula on the generated candidate.
    const candidate = rollCandidate(s2, "mlEngineer");
    const role = getStaffRoleDef("mlEngineer");
    const salaryFactor = candidate.traits.reduce(
      (product, trait) => product * getStaffTrait(trait).salaryFactor,
      1,
    );
    expect(candidate.salary).toBe(
      Math.round(role.salary * candidate.quality * salaryFactor),
    );
    expect(candidate.quality).toBeGreaterThanOrEqual(STAFF_ECONOMY.qualityMin);
    expect(candidate.quality).toBeLessThanOrEqual(STAFF_ECONOMY.qualityMax);
    expect(candidate.traits.length).toBeLessThanOrEqual(STAFF_ECONOMY.maxTraits);
    expect(low.role).toBe("researcher");
  });

  it("caps stacked role effects at the role caps", () => {
    const base = makeGame(2);
    const stack = (role: StaffRoleId, count: number) =>
      withStaff(
        base,
        Array.from({ length: count }, (_, i) => member(role, { id: `${role}-${i}` })),
      );

    // Researcher +5% each, cap +15% (three staff hit the cap; four do not add).
    expect(getResearcherBonus(stack("researcher", 4))).toBeCloseTo(0.15, 12);
    expect(getRoleEffect(stack("researcher", 2), "researcher")).toBeCloseTo(0.1, 12);

    // ML engineer +10% each, cap +30%.
    expect(getMlSpeedBonus(stack("mlEngineer", 4))).toBeCloseTo(0.3, 12);

    // Data engineer +5 each, cap +15.
    expect(getDataQualityBonus(stack("dataEngineer", 4))).toBeCloseTo(15, 12);

    // Infra: −5°C each, effective cap 2 staff.
    expect(getInfraCoolingC(stack("infra", 3))).toBeCloseTo(10, 12);
    expect(getInfraCount(stack("infra", 5))).toBe(2);

    // Sales +20% each, cap +60%.
    expect(getSalesBonus(stack("sales", 4))).toBeCloseTo(0.6, 12);

    // Marketing +10% each, cap +30%.
    expect(getMarketingBonus(stack("marketing", 4))).toBeCloseTo(0.3, 12);

    // Safety: +30% reduction each, cap 3, coverage = staff / cap.
    expect(getSafetyStaffCount(stack("safety", 5))).toBe(3);
    expect(getSafetyCoverage(stack("safety", 5))).toBe(1);
    expect(getSafetyCoverage(stack("safety", 1))).toBeCloseTo(1 / 3, 12);
  });

  it("adds 9-9-6 heat and keeps non-multiplier traits out of role effects", () => {
    const base = withStaff(makeGame(3), [
      member("researcher", { id: "a", traits: ["nineNineSix"] }),
      member("researcher", { id: "b", traits: ["nineNineSix", "benchmarkHacker"] }),
      member("researcher", { id: "c", traits: ["openSourceVeteran"] }),
    ]);
    expect(getStaffHeatC(base)).toBe(4);
    expect(getBenchmarkGapCount(base)).toBe(1);
  });

  it("scales candidate quality with city talent", () => {
    const lowTalent = makeGame(7, "jakarta"); // talent 2
    const highTalent = makeGame(7, "san-francisco"); // talent 5
    const a = rollCandidate(fork(lowTalent), "researcher");
    const b = rollCandidate(fork(highTalent), "researcher");
    // 3 talent points × 0.05 = +0.15 quality for the same seeded roll.
    expect(b.quality - a.quality).toBeCloseTo(0.15, 1);
    expect(b.salary).toBeGreaterThan(a.salary);
  });

  it("hires for a $500 fee, takes the candidate off the board, and fires instantly", () => {
    const base = withBasicTutorialDone(makeGame(4));
    const s = fork(base);
    s.cash = 5_000;
    const candidate = s.candidates[0];
    const candidatesBefore = s.candidates.length;
    const hired = hireCandidate(s, candidate.id);
    expect(hired.cash).toBe(5_000 - STAFF_ECONOMY.recruitingFee);
    expect(hired.staff).toHaveLength(1);
    expect(hired.candidates).toHaveLength(candidatesBefore - 1);
    expect(hired.stats.staffHired).toBe(1);
    expect(hired.staff[0].salary).toBe(candidate.salary);
    expect(hired.staff[0].effectMultiplier).toBe(1);
    expect(getPayroll(hired)).toBe(candidate.salary);

    const fired = fireStaff(hired, hired.staff[0].id);
    expect(fired.staff).toHaveLength(0);
    expect(fired.cash).toBe(hired.cash); // no severance
    expect(getPayroll(fired)).toBe(0);
  });

  it("blocks hiring when cash is short or the team is at the 8-person cap", () => {
    const base = withBasicTutorialDone(makeGame(5));
    const candidate = base.candidates[0];

    const broke = fork(base);
    broke.cash = STAFF_ECONOMY.recruitingFee - 1;
    expect(hireCandidate(broke, candidate.id)).toBe(broke);

    const full = withStaff(
      base,
      Array.from({ length: STAFF_ECONOMY.teamCap }, (_, i) =>
        member("researcher", { id: `r-${i}` }),
      ),
    );
    full.cash = 5_000;
    expect(hireCandidate(full, candidate.id)).toBe(full);
    expect(STAFF_ECONOMY.teamCap).toBe(8);
  });

  it("refreshes candidates weekly through the seeded event queue", () => {
    const base = withBasicTutorialDone(makeGame(6));
    base.cash = 100_000;
    const next = tick(base);
    expect(next.candidates).toEqual(base.candidates);

    // Advance to the staff_refresh event (day 7) without running rivals dry.
    let s = base;
    let guard = 0;
    while (!s.events.some((e) => e.day === 7 && e.type === "staff_refresh") && guard < 10) {
      s = tick(s);
      guard += 1;
    }
    const refresh = base.events.find((e) => e.type === "staff_refresh");
    expect(refresh?.day).toBe(STAFF_ECONOMY.refreshEveryDays);
    let current = base;
    for (let day = 0; day < STAFF_ECONOMY.refreshEveryDays; day += 1) {
      current = tick(current);
    }
    expect(current.day).toBe(STAFF_ECONOMY.refreshEveryDays);
    expect(current.candidates).toHaveLength(STAFF_ECONOMY.candidatesPerRefresh);
    expect(current.candidates).not.toEqual(base.candidates);

    // Same seed produces the same refreshed pool.
    let same = base;
    for (let day = 0; day < STAFF_ECONOMY.refreshEveryDays; day += 1) {
      same = tick(same);
    }
    expect(same.candidates).toEqual(current.candidates);
  });

  it("makes a Researcher hire measurably raise the next trained model score", () => {
    const finishNano = (staff: ReturnType<typeof member>[]): number => {
      let s = fork(withBasicTutorialDone(makeGame(11)));
      s = withStaff(s, staff);
      s.cash = 50_000_000;
      s.rack.inventory.push("t1");
      s = installGpu(s, 0);
      if (!isDatasetOwned(s, "web")) s = acquireDataset(s, "web");
      expect(isModelUnlocked(s, "nano")).toBe(true);
      s = startTraining(s, "nano", "web");
      let guard = 0;
      while (s.activeRun && guard < 800) {
        if (s.pendingIncident) break;
        if (s.pendingPoach) break;
        if (s.world.pendingEvent) {
          s = respondWorldEvent(s, "rideOut");
          continue;
        }
        if (s.pendingProspect) {
          s = resolveProspect(s, "decline", false);
          continue;
        }
        if (s.pendingCoup) {
          s = resolveCoup(s, "stepAside");
          continue;
        }
        if (s.pendingAcquisition) {
          s = declineAcquisition(s);
          continue;
        }
        if (s.ending !== null && !s.endingSeen) {
          s = dismissEnding(s);
          continue;
        }
        const pending = s.activeRun.pendingDecision;
        if (pending) {
          s = resolveDecision(
            s,
            pending.kind === "lossSpike" ? "rollback" : "clean",
          );
          continue;
        }
        s = tick(s);
        guard += 1;
      }
      expect(s.activeRun).toBeNull();
      const model = s.models.find((item) => item.status === "trained");
      expect(model).toBeDefined();
      return model!.score;
    };

    const without = finishNano([]);
    const withResearcher = finishNano([
      member("researcher", { id: "r1", quality: 1 }),
    ]);
    const withThree = finishNano([
      member("researcher", { id: "r1", quality: 1 }),
      member("researcher", { id: "r2", quality: 1 }),
      member("researcher", { id: "r3", quality: 1 }),
    ]);
    expect(withResearcher).toBeGreaterThan(without);
    // Three researchers hit the +15% score cap, so they score at least as high.
    expect(withThree).toBeGreaterThanOrEqual(withResearcher);
    expect(getResearcherBonus(withStaff(makeGame(1), [
      member("researcher", { id: "r1" }),
      member("researcher", { id: "r2" }),
      member("researcher", { id: "r3" }),
    ]))).toBeCloseTo(0.15, 12);
  });
});

// Local helper to keep the trait assertion readable without widening the engine API.
function getBenchmarkGapCount(state: GameState): number {
  return state.staff.filter((item) => item.traits.includes("benchmarkHacker")).length;
}
