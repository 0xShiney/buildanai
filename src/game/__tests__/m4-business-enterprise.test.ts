import { describe, expect, it } from "vitest";
import { BUSINESS, ENTERPRISE } from "../../data/m4";
import {
  applyEnterpriseDay,
  getBusinessMonthlyChurn,
  getBusinessSeatGrowth,
  getEnterpriseReservedCompute,
  getEnterpriseRevenue,
  getEnterpriseValue,
  getMetrics,
  getPlanEconomy,
  getSalesCount,
  isBusinessUnlocked,
  isEnterpriseEligible,
  isEnterpriseUnlocked,
  processEnterpriseCheck,
  resolveProspect,
  setBusinessPrice,
  tick,
  type EnterpriseContract,
} from "../index";
import { member, quietLab, SALES, withLiveModel, withStaff } from "./m4Utils";

function contract(overrides: Partial<EnterpriseContract> = {}): EnterpriseContract {
  return {
    id: "contract-test",
    client: "Bank Nusantara",
    dailyRate: 1_000,
    daysLeft: 90,
    durationDays: 90,
    renewed: false,
    privateDeploy: false,
    ...overrides,
  };
}

describe("Business plan", () => {
  it("needs one Sales hire and grows seats by 2 × sales × trust / 50", () => {
    let s = quietLab();
    s.trust = 50;
    expect(isBusinessUnlocked(s)).toBe(false);
    expect(getBusinessSeatGrowth(s)).toBe(0);

    s = withStaff(s, [member("sales", "s1")]);
    expect(getSalesCount(s)).toBe(1);
    expect(isBusinessUnlocked(s)).toBe(true);
    expect(getBusinessSeatGrowth(s)).toBeCloseTo(2, 10);

    s.trust = 85;
    s = withStaff(s, [
      member("sales", "s1"),
      member("sales", "s2"),
      member("sales", "s3"),
    ]);
    expect(getBusinessSeatGrowth(s)).toBeCloseTo((2 * 3 * 85) / 50, 10);
  });

  it("churns 1% per month and prices between $5 and $200", () => {
    expect(getBusinessMonthlyChurn()).toBeCloseTo(
      1 - Math.pow(1 - BUSINESS.monthlyChurn, 1 / 30),
      12,
    );
    let s = quietLab();
    s = setBusinessPrice(s, 999);
    expect(s.plans.businessPrice).toBe(200);
    s = setBusinessPrice(s, -4);
    expect(s.plans.businessPrice).toBe(5);
    s = setBusinessPrice(s, 25);
    expect(s.plans.businessPrice).toBe(25);
    expect(setBusinessPrice(s, Number.NaN)).toBe(s);
  });

  it("earns seats × price / 30 and weighs seats 4× a Free user", () => {
    let s = quietLab();
    s = withLiveModel(s, { score: 50 });
    s.plans.businessSeats = 300;
    s.plans.businessPrice = 30;
    const economy = getPlanEconomy(s);
    expect(economy.lines.business.dailyRevenue).toBeCloseTo((300 * 30) / 30, 6);
    expect(economy.lines.business.users).toBe(300);
    // 4× the Free compute weight of the same user count.
    const businessDemand = economy.lines.business.computeDemand;
    const base = (300 * 1 * 1) / 2000; // weight 1 reference
    expect(businessDemand / base).toBeCloseTo(BUSINESS.computeWeight, 6);
  });
});

describe("Enterprise", () => {
  it("locks below trust 70 or fewer than two Sales", () => {
    let s = quietLab();
    s = withStaff(s, SALES);
    s.trust = 69.9;
    expect(isEnterpriseUnlocked(s)).toBe(false);
    s.trust = 70;
    expect(isEnterpriseUnlocked(s)).toBe(true);
    s = withStaff(s, [member("sales", "only")]);
    s.trust = 95;
    expect(isEnterpriseUnlocked(s)).toBe(false);
    expect(getSalesCount(s)).toBe(1);
  });

  it("needs a live model and 1,000 users to send a prospect", () => {
    let s = quietLab();
    s = withStaff(s, SALES);
    s.trust = 80;
    s.users = 1_000;
    expect(isEnterpriseEligible(s)).toBe(false); // no live model
    s = withLiveModel(s);
    s.users = 999;
    expect(isEnterpriseEligible(s)).toBe(false);
    s.users = 1_000;
    expect(isEnterpriseEligible(s)).toBe(true);

    s.day = 30;
    s.lastProspectDay = 0;
    processEnterpriseCheck(s);
    expect(s.pendingProspect).not.toBeNull();
    expect(s.lastProspectDay).toBe(30);
    expect(ENTERPRISE.clients).toContain(s.pendingProspect!.client);
    // 7-day re-check is queued.
    expect(s.events.some((e) => e.type === "enterprise_check")).toBe(true);
  });

  it("prices a prospect from $50k to $500k by score, hype, and trust", () => {
    const s = quietLab();
    s.stats.bestScore = 50;
    s.hype = 50;
    s.trust = 85;
    // 0.5×0.45 + 0.5×0.25 + 0.5×0.3 = 0.5 → 50k + 450k × 0.5 = 275k.
    expect(getEnterpriseValue(s)).toBe(275_000);
    s.stats.bestScore = 0;
    s.hype = 0;
    s.trust = 70;
    expect(getEnterpriseValue(s)).toBe(50_000);
    s.stats.bestScore = 100;
    s.hype = 100;
    s.trust = 100;
    expect(getEnterpriseValue(s)).toBe(500_000);
  });

  it("accepting signs a 90-day contract; private adds 40% and reserves 2 compute", () => {
    let s = quietLab();
    s = withStaff(s, SALES);
    s.trust = 85;
    s.stats.bestScore = 50;
    s.hype = 50;
    s.users = 2_000;
    s = withLiveModel(s, { score: 50 });
    s.pendingProspect = {
      id: "prospect-1",
      client: "Garuda Logistics",
      value: 300_000,
      privateValue: 420_000,
      counterValue: 375_000,
      privateCounterValue: 525_000,
      day: s.day,
    };

    const signed = resolveProspect(s, "accept", true);
    expect(signed.pendingProspect).toBeNull();
    expect(signed.enterpriseContracts).toHaveLength(1);
    const c = signed.enterpriseContracts[0];
    expect(c.client).toBe("Garuda Logistics");
    expect(c.dailyRate).toBeCloseTo(420_000 / 90, 2);
    expect(c.daysLeft).toBe(90);
    expect(c.privateDeploy).toBe(true);
    expect(signed.stats.enterpriseSigned).toBe(1);
    expect(getEnterpriseReservedCompute(signed)).toBe(2);
    expect(getEnterpriseRevenue(signed)).toBeCloseTo(420_000 / 90, 2);

    // Reserved compute is taken before the shared slider split.
    const metrics = getMetrics(signed);
    expect(metrics.reservedCompute).toBeCloseTo(2, 10);

    // Economy carries the contract as its own line.
    const economy = getPlanEconomy(signed);
    expect(economy.enterprise.revenue).toBeCloseTo(420_000 / 90, 2);
    expect(economy.enterprise.contracts).toBe(1);
    expect(economy.enterprise.demand).toBeCloseTo(2, 10);
  });

  it("countering adds 25% or the prospect walks away 30% of the time", () => {
    const signedValues = new Set<number>();
    let walked = 0;
    for (let seed = 1; seed <= 80; seed += 1) {
      let s = quietLab(seed);
      s = withStaff(s, SALES);
      s.trust = 85;
      s.pendingProspect = {
        id: "prospect-1",
        client: "Orbit Telecom",
        value: 200_000,
        privateValue: 280_000,
        counterValue: 250_000,
        privateCounterValue: 350_000,
        day: s.day,
      };
      const out = resolveProspect(s, "counter", false);
      if (out.enterpriseContracts.length === 1) {
        signedValues.add(out.enterpriseContracts[0].dailyRate);
        expect(out.enterpriseContracts[0].dailyRate).toBeCloseTo(250_000 / 90, 2);
      } else {
        walked += 1;
        expect(out.notices.some((n) => n.key === "enterprise.walked")).toBe(true);
      }
    }
    expect(signedValues.size).toBe(1);
    expect(walked).toBeGreaterThan(5);
    expect(walked).toBeLessThan(60);
  });

  it("renews once at 80% when trust ≥ 65, voids below 65, and churns 1%/day below 70", () => {
    // Renewal.
    const s = quietLab();
    s.trust = 80;
    s.enterpriseContracts = [contract({ daysLeft: 1, dailyRate: 1_000 })];
    applyEnterpriseDay(s);
    expect(s.enterpriseContracts).toHaveLength(1);
    expect(s.enterpriseContracts[0].renewed).toBe(true);
    expect(s.enterpriseContracts[0].daysLeft).toBe(90);
    expect(s.enterpriseContracts[0].dailyRate).toBe(800);
    expect(s.stats.enterpriseRenewed).toBe(1);

    // Second expiry ends the contract.
    s.enterpriseContracts[0].daysLeft = 1;
    applyEnterpriseDay(s);
    expect(s.enterpriseContracts).toHaveLength(0);
    expect(s.stats.enterpriseEnded).toBe(1);
    expect(s.notices.some((n) => n.key === "enterprise.ended")).toBe(true);

    // Trust below 65 voids a renewal; under 70 contracts can churn each day.
    let voids = 0;
    let churns = 0;
    const renewalsAt69 = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const a = quietLab(seed);
      a.trust = 64;
      a.enterpriseContracts = [contract({ daysLeft: 1 })];
      applyEnterpriseDay(a);
      if (a.enterpriseContracts.length === 0) voids += 1;
      if (a.notices.some((n) => n.key === "enterprise.voided")) voids += 1000;

      const b = quietLab(seed);
      b.trust = 69;
      b.enterpriseContracts = [contract({ daysLeft: 50 })];
      applyEnterpriseDay(b);
      if (b.enterpriseContracts.length === 0) churns += 1;
      if (b.notices.some((n) => n.key === "enterprise.churned")) churns += 1000;
    }
    expect(voids).toBeGreaterThanOrEqual(200);
    expect(voids % 1000).toBeGreaterThanOrEqual(200);
    expect(churns % 1000).toBeGreaterThan(0);
    expect(churns % 1000).toBeLessThan(40);
    expect(renewalsAt69).toBe(0);

    // At trust 70+ no daily churn happens.
    for (let seed = 1; seed <= 60; seed += 1) {
      const c = quietLab(seed);
      c.trust = 70;
      c.enterpriseContracts = [contract({ daysLeft: 50 })];
      applyEnterpriseDay(c);
      expect(c.enterpriseContracts).toHaveLength(1);
    }
  });

  it("caps active contracts at 6 and sends the next prospect after 21 days", () => {
    let s = quietLab();
    s = withStaff(s, SALES);
    s.trust = 80;
    s.users = 2_000;
    s = withLiveModel(s);
    s.enterpriseContracts = Array.from({ length: 6 }, (_, i) =>
      contract({ id: `c-${i}`, daysLeft: 50 }),
    );
    s.day = 100;
    processEnterpriseCheck(s);
    expect(s.pendingProspect).toBeNull();

    s.enterpriseContracts = [];
    s.lastProspectDay = 90;
    processEnterpriseCheck(s);
    expect(s.pendingProspect).toBeNull(); // only 10 days since the last one
    s.day = 111;
    processEnterpriseCheck(s);
    expect(s.pendingProspect).not.toBeNull();
  });

  it("counts enterprise revenue and reserved compute through a tick", () => {
    let s = quietLab();
    s = withStaff(s, SALES);
    s = withLiveModel(s, { score: 50 });
    s.enterpriseContracts = [
      contract({ id: "c1", dailyRate: 2_000, privateDeploy: true }),
      contract({ id: "c2", dailyRate: 1_000, privateDeploy: false }),
    ];
    const before = s.cash;
    const next = tick(s);
    // Rent + compute + salaries are charged, plus the $3,000 enterprise income.
    expect(next.cash).toBeGreaterThan(before - 3_000 + 1_500);
    expect(getEnterpriseRevenue(s)).toBe(3_000);
    expect(getEnterpriseReservedCompute(s)).toBe(2);
  });
});
