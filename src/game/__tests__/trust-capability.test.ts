import { describe, expect, it } from "vitest";
import { getModelTier } from "../../data/models";
import {
  FLYWHEEL,
  INCIDENTS,
  RED_TEAM,
  TRUST,
} from "../../data/m3";
import { STAFF_ECONOMY } from "../../data/staff";
import {
  applyIncidentEffects,
  clampTrust,
  computeGapBase,
  gapAfterSafety,
  getHackerGapDebt,
  getHackerScoreBonus,
  getIncidentChance,
  getOutageHours,
  getRedTeamCost,
  getResearcherScoreMultiplier,
  getSafetyGapDebt,
  getTrustChurnMultiplier,
  redTeamEval,
  respondIncident,
  rollIncidents,
  roundGap,
  setModelSafetyShare,
  tick,
  type PendingIncident,
  type StaffRoleId,
  type StaffTraitId,
} from "../index";
import {
  addModel as addTestModel,
  fork,
  makeGame,
  makeModelRecord,
  withBasicTutorialDone,
} from "./testUtils";

function staff(
  role: StaffRoleId,
  options: { id?: string; traits?: StaffTraitId[]; effectMultiplier?: number } = {},
) {
  return {
    id: options.id ?? `staff-${role}`,
    role,
    quality: 1,
    traits: options.traits ?? [],
    salary: 100,
    hiredDay: 0,
    effectMultiplier: options.effectMultiplier ?? 1,
  };
}

function pending(type: PendingIncident["type"]): PendingIncident {
  const base = { id: "incident-test", type, modelId: "m1", trustLoss: 0, userLossPct: 0, fine: 0 };
  switch (type) {
    case "jailbreak":
      return { ...base, trustLoss: INCIDENTS.jailbreak.trustLoss, userLossPct: INCIDENTS.jailbreak.userLossPct };
    case "hallucination":
      return { ...base, trustLoss: INCIDENTS.hallucination.trustLoss };
    case "lawsuit":
      return { ...base, trustLoss: INCIDENTS.lawsuit.trustLoss, fine: INCIDENTS.lawsuit.fine };
    case "outage": {
      const hours = INCIDENTS.outage.baseHours;
      return { ...base, trustLoss: hours * INCIDENTS.outage.trustLossPerHour, hours };
    }
  }
}

describe("trust and incidents", () => {
  it("computes the churn multiplier from trust", () => {
    const s = makeGame(1);
    s.trust = 100;
    expect(getTrustChurnMultiplier(s)).toBeCloseTo(0.5, 12);
    s.trust = 50;
    expect(getTrustChurnMultiplier(s)).toBeCloseTo(1.0, 12);
    s.trust = 0;
    expect(getTrustChurnMultiplier(s)).toBeCloseTo(1.5, 12);
    s.trust = -20;
    expect(clampTrust(s.trust)).toBe(TRUST.min);
    s.trust = 200;
    expect(clampTrust(s.trust)).toBe(TRUST.max);
  });

  it("computes incident chance from gap, safety coverage, staff, and forced collection", () => {
    const s = makeGame(2);
    const model = makeModelRecord(s, "nano", "live", { score: 25 });
    model.gap = 2;

    // gap × 0.002 + (1 − 0) × 0.001 = 0.005
    expect(getIncidentChance(s, model)).toBeCloseTo(0.005, 12);

    // One safety staff: coverage 1/3 and a 30% cut after the base chance.
    s.staff = [staff("safety", { id: "s1" })];
    const oneSafety =
      (2 * INCIDENTS.gapChancePerPoint +
        (1 - 1 / INCIDENTS.safetyStaffCap) * INCIDENTS.baseChance) *
      (1 - INCIDENTS.safetyChanceReduction);
    expect(getIncidentChance(s, model)).toBeCloseTo(oneSafety, 12);

    // Three safety staff cap coverage at 100% and cut the leftover chance.
    s.staff = [
      staff("safety", { id: "s1" }),
      staff("safety", { id: "s2" }),
      staff("safety", { id: "s3" }),
      staff("safety", { id: "s4" }),
    ];
    const threeSafety =
      (2 * INCIDENTS.gapChancePerPoint + 0) *
      (1 - 3 * INCIDENTS.safetyChanceReduction);
    expect(getIncidentChance(s, model)).toBeCloseTo(threeSafety, 12);
    expect(getIncidentChance(s, model)).toBeCloseTo(0.004 * 0.1, 12);

    // Forced collection raises incident chance by 50%.
    const withoutForced = getIncidentChance(makeGame(2), model);
    const forced = fork(makeGame(2));
    forced.forcedCollection = true;
    forced.trust = 50;
    expect(getIncidentChance(forced, model)).toBeCloseTo(
      withoutForced * FLYWHEEL.forcedIncidentFactor,
      12,
    );
  });

  it("scales outage hours down with Infra/SRE staff", () => {
    const s = makeGame(3);
    expect(getOutageHours(s)).toBe(INCIDENTS.outage.baseHours);
    s.staff = [staff("infra", { id: "i1" })];
    expect(getOutageHours(s)).toBe(INCIDENTS.outage.baseHours - 1);
    s.staff = [staff("infra", { id: "i1" }), staff("infra", { id: "i2" })];
    expect(getOutageHours(s)).toBe(INCIDENTS.outage.baseHours - 2);
    s.staff = [
      staff("infra", { id: "i1" }),
      staff("infra", { id: "i2" }),
      staff("infra", { id: "i3" }),
    ];
    expect(getOutageHours(s)).toBe(INCIDENTS.outage.baseHours - INCIDENTS.outage.sreCap);
    expect(getOutageHours(s)).toBeGreaterThanOrEqual(INCIDENTS.outage.minHours);
  });

  it("applies each incident's immediate effect", () => {
    const cases: Array<[PendingIncident["type"], number, number, number]> = [
      ["jailbreak", 10, 0.05, 0],
      ["hallucination", 10, 0, 0],
      ["lawsuit", 15, 0, 5_000],
      ["outage", 15, 0, 0],
    ];
    for (const [type, trustLoss, userLoss, fine] of cases) {
      const s = makeGame(4);
      s.trust = 60;
      s.users = 1_000;
      s.cash = 20_000;
      applyIncidentEffects(s, pending(type));
      expect(s.trust).toBeCloseTo(60 - trustLoss, 10);
      expect(s.users).toBeCloseTo(1_000 * (1 - userLoss), 10);
      expect(s.cash).toBe(20_000 - fine);
    }
  });

  it("runs an incident chain and recovers trust through a postmortem", () => {
    let base = withBasicTutorialDone(makeGame(8));
    base.cash = 1_000_000;
    base.users = 400;
    base.hype = 40;
    base = addTestModel(
      base,
      makeModelRecord(base, "nano", "live", { score: 25, userCap: 1_000_000 }),
    );
    base.models[base.models.length - 1].gap = 30;
    base.pendingIncident = null;

    let s = base;
    let guard = 0;
    let postmortems = 0;
    const startTrust = s.trust;
    while (postmortems === 0 && guard < 300) {
      if (s.pendingIncident) {
        const before = s.trust;
        s = respondIncident(s, "postmortem");
        expect(s.pendingIncident).toBeNull();
        expect(s.trust).toBeCloseTo(Math.min(100, before + TRUST.postmortem.trustGain), 10);
        expect(s.cash).toBeGreaterThan(0);
        postmortems += 1;
        continue;
      }
      s = tick(s);
      guard += 1;
      expect(s.day).toBeGreaterThan(base.day);
    }
    expect(s.stats.incidents).toBeGreaterThanOrEqual(1);
    expect(postmortems).toBeGreaterThanOrEqual(1);
    expect(s.stats.postmortems).toBe(postmortems);
    expect(s.trust).toBeLessThan(startTrust);
    // The simulation keeps moving after the dialog is resolved.
    const nextDay = tick(s).day;
    expect(nextDay).toBe(s.day + 1);
  });

  it("rolls a pending incident directly when the seeded chance hits", () => {
    let triggered = 0;
    for (let seed = 1; seed <= 30; seed += 1) {
      const s = fork(makeGame(seed));
      s.staff = [];
      s.models = [
        { ...makeModelRecord(s, "nano", "live", { score: 25 }), gap: 100 },
      ];
      rollIncidents(s);
      if (s.pendingIncident) {
        triggered += 1;
        expect(["jailbreak", "hallucination", "lawsuit", "outage"]).toContain(
          s.pendingIncident.type,
        );
        expect(s.trust).toBeLessThan(50);
        expect(s.stats.incidents).toBe(1);
      }
    }
    // gap 100 => 20.1% per day, so many seeds must trigger.
    expect(triggered).toBeGreaterThan(0);
  });

  it("deny has a seeded 30% leak chance and keeps the costs separate", () => {
    let leaks = 0;
    let clean = 0;
    for (let seed = 1; seed <= 120; seed += 1) {
      const s = makeGame(seed);
      s.trust = 60;
      s.cash = 10_000;
      s.hype = 30;
      s.pendingIncident = pending("hallucination");
      s.trust = 50; // after the −10 hit
      const next = respondIncident(s, "deny");
      expect(next.pendingIncident).toBeNull();
      expect(next.cash).toBe(10_000);
      expect(next.hype).toBe(30);
      expect(next.stats.deniedIncidents).toBe(1);
      if (next.stats.incidentLeaks === 1) {
        leaks += 1;
        expect(next.trust).toBeCloseTo(50 - TRUST.deny.leakTrustPenalty, 10);
      } else {
        clean += 1;
        expect(next.trust).toBeCloseTo(50, 10);
      }
    }
    expect(leaks).toBeGreaterThan(0);
    expect(clean).toBeGreaterThan(0);
    expect(leaks + clean).toBe(120);
    expect(TRUST.deny.leakChance).toBe(0.3);
  });

  it("postmortem costs $1,000, gives +5 trust back, and takes hype −5", () => {
    const s = fork(makeGame(9));
    s.trust = 40;
    s.cash = 5_000;
    s.hype = 30;
    s.pendingIncident = pending("hallucination");
    const next = respondIncident(s, "postmortem");
    expect(next.pendingIncident).toBeNull();
    expect(next.cash).toBe(4_000);
    expect(next.trust).toBe(45);
    expect(next.hype).toBe(25);
    expect(next.stats.postmortems).toBe(1);
    expect(next.notices.at(-1)?.key).toBe("incident.postmortem");
    // Asking again does nothing.
    expect(respondIncident(next, "postmortem")).toBe(next);

    // Cannot afford the postmortem: keep the dialog open.
    const broke = fork(s);
    broke.cash = TRUST.postmortem.cost - 1;
    expect(respondIncident(broke, "postmortem")).toBe(broke);
  });

  it("freezes tick while an incident waits for an answer", () => {
    const s = fork(makeGame(10));
    s.pendingIncident = pending("hallucination");
    expect(tick(s)).toBe(s);
  });
});

describe("true capability and red team eval", () => {
  it("computes gap base from data quality, hackers, and safety staff", () => {
    expect(computeGapBase(60, 0, 0)).toBeCloseTo(3, 12); // (90 − 60) / 10
    expect(computeGapBase(60, 1, 0)).toBeCloseTo(6, 12); // +3 hacker debt
    expect(computeGapBase(60, 1, 1)).toBeCloseTo(4, 12); // −2 safety staff
    expect(computeGapBase(90, 0, 0)).toBeCloseTo(0, 12);
    expect(computeGapBase(100, 0, 0)).toBeCloseTo(0, 12); // max(0, ...)
    expect(computeGapBase(60, 2, 4)).toBeCloseTo(3 + 6 - 6, 12); // safety staff capped at 3
  });

  it("applies post-training safety share up to 0.2 gap points", () => {
    expect(gapAfterSafety(4, 0)).toBeCloseTo(4, 12);
    expect(gapAfterSafety(4, 0.5)).toBeCloseTo(3.9, 12);
    expect(gapAfterSafety(4, 1)).toBeCloseTo(3.8, 12);
    expect(gapAfterSafety(0.1, 1)).toBe(0); // never negative
    expect(RED_TEAM.safetyShares).toEqual([0, 0.5, 1]);
    expect(RED_TEAM.defaultSafetyShare).toBe(0.5);
  });

  it("prices red team eval at 10% of training work × $15", () => {
    for (const tierId of ["nano", "small", "medium"] as const) {
      const tier = getModelTier(tierId);
      expect(getRedTeamCost(tierId)).toBeCloseTo(
        tier.work * RED_TEAM.workFraction * RED_TEAM.computeDayCost,
        8,
      );
    }
    expect(getRedTeamCost("nano")).toBeCloseTo(
      getModelTier("nano").work * 0.1 * 15,
      8,
    );
  });

  it("red team eval reveals true capability, halves gap, and charges cash", () => {
    let s = makeGame(12);
    s.cash = 100_000;
    s = addTestModel(s, makeModelRecord(s, "nano", "trained", { score: 30 }));
    const id = s.models[s.models.length - 1].id;
    const model = s.models.find((item) => item.id === id)!;
    model.gapBase = 4;
    model.safetyShare = 0.5;
    model.redTeamDone = false;
    model.gap = gapAfterSafety(4, 0.5); // 3.9
    model.trueCapability = 30 - model.gap;

    const cost = getRedTeamCost("nano");
    const before = s;
    const next = redTeamEval(s, id);
    expect(next).not.toBe(before);
    const done = next.models.find((item) => item.id === id)!;
    expect(next.cash).toBeCloseTo(100_000 - cost, 8);
    expect(done.redTeamDone).toBe(true);
    expect(done.trueCapabilityRevealed).toBe(true);
    expect(done.gap).toBeCloseTo(roundGap(3.9 * 0.5), 12); // 1.95
    expect(done.trueCapability).toBe(
      Math.round((30 - roundGap(3.9 * 0.5)) * 10) / 10,
    );
    expect(done.score).toBe(30); // benchmark score stays public
    expect(next.stats.redTeamEvals).toBe(1);

    // A second eval is a no-op.
    expect(redTeamEval(next, id)).toBe(next);

    // Not enough cash: no change.
    const broke = fork(s);
    broke.cash = cost - 1;
    expect(redTeamEval(broke, id)).toBe(broke);

    // Only trained models can be evaluated.
    const live = addTestModel(fork(s), makeModelRecord(s, "small", "live", { score: 30 }));
    const liveId = live.models[live.models.length - 1].id;
    expect(redTeamEval(live, liveId)).toBe(live);
  });

  it("lets the player change the safety split before release, updating gap and true capability", () => {
    let s = makeGame(13);
    s = addTestModel(s, makeModelRecord(s, "nano", "trained", { score: 30 }));
    const id = s.models[s.models.length - 1].id;
    const model = s.models.find((item) => item.id === id)!;
    model.gapBase = 4;
    model.safetyShare = 0.5;
    model.gap = gapAfterSafety(4, 0.5);
    model.trueCapability = 30 - model.gap;
    s.pendingIncident = null;

    const safe = setModelSafetyShare(s, id, 1);
    const safeModel = safe.models.find((item) => item.id === id)!;
    expect(safeModel.safetyShare).toBe(1);
    expect(safeModel.gap).toBeCloseTo(3.8, 12);
    expect(safeModel.trueCapability).toBeCloseTo(26.2, 10);

    const risky = setModelSafetyShare(safe, id, 0);
    expect(risky.models.find((item) => item.id === id)!.gap).toBeCloseTo(4, 12);

    // Invalid share and live models are rejected.
    expect(setModelSafetyShare(s, id, 0.25)).toBe(s);
    expect(setModelSafetyShare(s, id, 0.5)).toBe(s);
    const live = addTestModel(fork(s), makeModelRecord(s, "small", "live", { score: 30 }));
    const liveId = live.models[live.models.length - 1].id;
    expect(setModelSafetyShare(live, liveId, 1)).toBe(live);
  });

  it("turns the benchmark hacker into a score bonus with gap debt", () => {
    const s = makeGame(14);
    s.staff = [
      staff("researcher", { id: "h1", traits: ["benchmarkHacker"] }),
      staff("researcher", { id: "h2", traits: ["benchmarkHacker"] }),
      staff("researcher", { id: "h3", traits: ["poachable"] }),
    ];
    expect(getHackerScoreBonus(s)).toBe(2 * RED_TEAM.hackerScoreBonus);
    expect(getHackerGapDebt(s)).toBe(2 * RED_TEAM.hackerGap);
    expect(getSafetyGapDebt(s)).toBe(0);
    s.staff.push(staff("safety", { id: "s1" }));
    expect(getSafetyGapDebt(s)).toBe(RED_TEAM.safetyStaffGapReduction);
  });

  it("caps the Researcher score multiplier at +15%", () => {
    expect(getResearcherScoreMultiplier(0)).toBe(1);
    expect(getResearcherScoreMultiplier(0.05)).toBeCloseTo(1.05, 12);
    expect(getResearcherScoreMultiplier(0.15)).toBeCloseTo(1.15, 12);
    expect(getResearcherScoreMultiplier(0.5)).toBeCloseTo(1.15, 12);
    expect(RED_TEAM.researcherScoreCap).toBe(0.15);
    expect(INCIDENTS.safetyStaffCap).toBe(3);
    expect(STAFF_ECONOMY.safetyCap).toBe(3);
  });
});
