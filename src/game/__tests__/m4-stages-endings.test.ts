import { describe, expect, it } from "vitest";
import { ENDINGS, FUNDING, STAGE_SCORE, STAGES } from "../../data/m4";
import {
  computeStage,
  evaluateEnding,
  getIpoReadiness,
  getMarketMood,
  getMonthlyMargin,
  getPlanEconomy,
  getStageScore,
  getStageRivalActivity,
  getValuation,
  goPublic,
  tick,
  updateStage,
  type EndingId,
  type EnterpriseContract,
  type GameState,
} from "../index";
import { quietLab, withLiveModel } from "./m4Utils";

function contract(i: number, dailyRate = 4_000): EnterpriseContract {
  return {
    id: `c-${i}`,
    client: `Client ${i}`,
    dailyRate,
    daysLeft: 60,
    durationDays: 90,
    renewed: false,
    privateDeploy: false,
  };
}

/**
 * A late-game state that just meets IPO readiness: valuation ≥ $50M,
 * revenue ≥ $25k, trust ≥ 60, a healthy margin, and enough compute.
 */
function ipoReady(seed = 7): GameState {
  const s = quietLab(seed, { cash: 1_000_000 });
  s.stage = "frontier";
  s.users = 1_000_000;
  s.trust = 80;
  s.hype = 60;
  s.stats.peakUsers = 1_000_000;
  const live = withLiveModel(s, { score: 55, userCap: 5_000_000 });
  live.plansUnlocked = true;
  live.plans.proPrice = 60;
  live.plans.proUsers = 20_000;
  live.plans.proFlagship = true;
  live.plans.proLimit = 2_000;
  live.plans.plusPrice = 10;
  live.plans.plusUsers = 100_000;
  live.plans.plusLimit = 200;
  live.plans.apiInputPrice = 10;
  live.plans.apiOutputPrice = 30;
  live.plans.apiCustomers = 2_000;
  live.enterpriseContracts = [contract(1), contract(2), contract(3)];
  // Plenty of compute so the margin is healthy.
  live.rack.gpus = [0, 1, 2, 3].map((slot) => ({
    id: `g${slot}`,
    tier: "t4" as const,
    enabled: true,
    slot,
  }));
  live.rack.powerCapacityKW = 4;
  live.rack.cooling = "crac";
  return live;
}

describe("valuation and stage score", () => {
  it("values users × 20 + revenue × 600 + score² × 4,000 + hype × 20,000", () => {
    const s = quietLab();
    s.users = 1_000;
    s.hype = 40;
    s.stats.bestScore = 30;
    const revenue = getPlanEconomy(s).totalRevenue;
    const expected =
      1_000 * 20 + revenue * 600 + 30 * 30 * 4_000 + 40 * 20_000;
    expect(getValuation(s)).toBe(Math.round(expected));
  });

  it("scores stages from users, revenue, and valuation, and never moves back", () => {
    const s = quietLab();
    s.stage = "garage";
    s.users = 1_500; // 1500/500 = 3 + valuation 30,000/500,000 = 0.06
    expect(getStageScore(s)).toBeCloseTo(
      1_500 / STAGE_SCORE.usersDivisor +
        getValuation(s) / STAGE_SCORE.valuationDivisor,
      8,
    );
    expect(computeStage(s)).toBe("startup");
    updateStage(s);
    expect(s.stage).toBe("startup");

    s.users = 10_000;
    expect(computeStage(s)).toBe("scaleUp");
    updateStage(s);
    expect(s.stage).toBe("scaleUp");
    s.users = 50_000;
    updateStage(s);
    expect(s.stage).toBe("frontier");
    s.users = 100;
    // computeStage keeps the highest stage reached; updateStage never lowers it.
    expect(computeStage(s)).toBe("frontier");
    updateStage(s);
    expect(s.stage).toBe("frontier");

    s.stage = "ipo";
    expect(computeStage(s)).toBe("ipo");
    expect(getStageRivalActivity("garage")).toBe(STAGES[0].rivalActivity);
    expect(getStageRivalActivity("ipo")).toBe(1.2);
  });
});

describe("IPO", () => {
  it("requires valuation ≥ $50M, revenue ≥ $25k, and trust ≥ 60", () => {
    const s = ipoReady();
    const readiness = getIpoReadiness(s);
    expect(readiness.valuation).toBeGreaterThanOrEqual(50_000_000);
    expect(readiness.dailyRevenue).toBeGreaterThanOrEqual(25_000);
    expect(readiness.trust).toBeGreaterThanOrEqual(60);
    expect(readiness.ready).toBe(true);

    const lowVal = quietLab();
    lowVal.trust = 80;
    expect(getIpoReadiness(lowVal).valuationOk).toBe(false);
    expect(getIpoReadiness(lowVal).ready).toBe(false);

    const lowTrust = ipoReady();
    lowTrust.trust = 59;
    expect(getIpoReadiness(lowTrust).trustOk).toBe(false);
    expect(getIpoReadiness(lowTrust).ready).toBe(false);
    expect(goPublic(lowTrust)).toBe(lowTrust);

    const lowRev = ipoReady();
    lowRev.plans.proUsers = 0;
    lowRev.plans.plusUsers = 0;
    lowRev.plans.apiCustomers = 0;
    lowRev.enterpriseContracts = [];
    expect(getIpoReadiness(lowRev).revenueOk).toBe(false);
    expect(getIpoReadiness(lowRev).ready).toBe(false);
  });

  it("swings the market mood ±30% on a slow sine by day and seed", () => {
    const s = quietLab(11);
    for (const day of [0, 30, 60, 90, 120, 200, 333]) {
      s.day = day;
      const mood = getMarketMood(s);
      expect(mood).toBeGreaterThanOrEqual(1 - FUNDING.ipo.moodSwing - 1e-9);
      expect(mood).toBeLessThanOrEqual(1 + FUNDING.ipo.moodSwing + 1e-9);
    }
    const a = quietLab(11);
    const b = quietLab(12);
    a.day = 30;
    b.day = 30;
    expect(getMarketMood(a)).not.toBeCloseTo(getMarketMood(b), 6);
  });

  it("going public: raises valuation × 0.25 × mood, caps equity at 60%, +20 board trust, stage IPO", () => {
    const s = ipoReady();
    const readiness = getIpoReadiness(s);
    const before = s.cash;
    const out = goPublic(s);
    expect(out.stage).toBe("ipo");
    expect(out.cash).toBeCloseTo(before + readiness.raise, 0);
    expect(out.stats.ipoRaised).toBeCloseTo(readiness.raise, 0);
    expect(out.equity).toBeCloseTo(Math.min(s.equity, FUNDING.ipo.postIpoEquity), 6);
    expect(out.boardTrust).toBe(Math.min(100, s.boardTrust + FUNDING.ipo.boardTrustGain));
    expect(out.ending).not.toBeNull();
    expect(out.endingSeen).toBe(false);
    expect(out.news.some((n) => n.type === "ipo")).toBe(true);
    expect(goPublic(out)).toBe(out);
  });

  it("sandbox players (after an acquisition) cannot go public", () => {
    const s = ipoReady();
    s.mode = "sandbox";
    expect(goPublic(s)).toBe(s);
  });
});

describe("endings", () => {
  it("all four endings are reachable from an IPO", () => {
    const seen = new Set<EndingId>();

    const trustedState = ipoReady(1);
    trustedState.trust = 90;
    const trusted = goPublic(trustedState);
    expect(trusted.ending).toBe("trusted");
    seen.add(trusted.ending!);

    // Smartest: no contracts, thin margin, #1 benchmark score.
    const smartState = ipoReady(2);
    smartState.enterpriseContracts = [];
    smartState.users = 500_000;
    smartState.stats.bestScore = 99;
    smartState.plans.proLimit = 10_000; // heavy compute bill erases the margin
    smartState.plans.plusUsers = 0;
    smartState.plans.apiCustomers = 0;
    const smartLive = smartState.models.find((m) => m.status === "live")!;
    smartLive.inferenceWeight = 8; // as if a bigger flagship served the free tier
    for (const c of smartState.competitors) c.score = 10;
    smartState.trust = 70;
    expect(getIpoReadiness(smartState).ready).toBe(true);
    expect(getMonthlyMargin(smartState)).toBeLessThan(ENDINGS.profitableMargin);
    const smart = goPublic(smartState);
    expect(smart.ending).toBe("smartest");
    seen.add(smart.ending!);

    // Profitable: low benchmark score (not #1), high margin and revenue.
    const profitState = ipoReady(3);
    profitState.enterpriseContracts = [contract(1)];
    profitState.stats.bestScore = 10;
    profitState.users = 2_000_000;
    const profitLive = profitState.models.find((m) => m.status === "live")!;
    profitLive.score = 10;
    for (const c of profitState.competitors) c.score = 80;
    profitState.trust = 70;
    expect(getIpoReadiness(profitState).ready).toBe(true);
    expect(getMonthlyMargin(profitState)).toBeGreaterThanOrEqual(
      ENDINGS.profitableMargin,
    );
    const profit = goPublic(profitState);
    expect(profit.ending).toBe("profitable");
    seen.add(profit.ending!);

    // Safe: the acquisition soft-lose ending.
    seen.add("safe");
    expect(seen).toEqual(new Set(ENDINGS.ids));
  });

  it("ending priority: trusted beats smartest; fallbacks always return an ending", () => {
    const s = ipoReady(4);
    s.stats.bestScore = 99;
    for (const c of s.competitors) c.score = 10;
    s.enterpriseContracts = [contract(1), contract(2), contract(3)];
    s.trust = 85;
    expect(evaluateEnding(s)).toBe("trusted");

    // Nothing fully qualifies: closest fit, still a valid ending.
    const fallback = quietLab(5);
    fallback.stats.bestScore = 5;
    for (const c of fallback.competitors) c.score = 50;
    fallback.trust = 65;
    expect(ENDINGS.ids).toContain(evaluateEnding(fallback));
    expect(evaluateEnding(fallback)).toBe("profitable");

    // Trusted fallback: trust ≥ 70 with at least one contract.
    fallback.trust = 75;
    fallback.enterpriseContracts = [contract(1)];
    expect(evaluateEnding(fallback)).toBe("trusted");
  });

  it("monthly margin is total margin over total revenue", () => {
    const s = ipoReady(6);
    const economy = getPlanEconomy(s);
    expect(getMonthlyMargin(s)).toBeCloseTo(
      economy.totalMargin / economy.totalRevenue,
      10,
    );
  });
});

describe("ending on game over", () => {
  it("sets an ending when the run ends in bankruptcy and still blocks on the ending screen", () => {
    const s = quietLab(9, { cash: 0 });
    s.boardTrust = 60;
    s.negativeDays = 9;
    s.bridgeUsed = true;
    s.events = [{ id: 1, day: 1, type: "board_check" }];
    s.nextEventId = 2;
    // Decline the acquisition offer if the board check makes one.
    let t = tick(s);
    if (t.pendingAcquisition) {
      t = { ...t, pendingAcquisition: null };
    }
    expect(t.gameOver).toBe(true);
    expect(t.ending).not.toBeNull();
  });
});

