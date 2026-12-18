import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import { getCity } from "../../data/cities";
import { getModelTier } from "../../data/models";
import { PLAN_ECONOMY, getPlan } from "../../data/plans";
import {
  getDailyCosts,
  getFreeGrowthFactor,
  getMetrics,
  getPlanEconomy,
  getPlanTargets,
  getPriceElasticity,
  getUserCap,
  isApiUnlocked,
  isPricingUnlocked,
  isProUnlocked,
  monthlyToDailyChurn,
  setApiPrice,
  setPlanLimit,
  setProFlagship,
  tick,
  type GameState,
} from "../index";
import {
  addModel,
  fork,
  makeGame,
  makeModelRecord,
  withBasicTutorialDone,
} from "./testUtils";

/** Four T2 GPUs with upgraded power and cooling: 14 compute, no overload. */
function healthyRack(state: GameState): GameState {
  const s = fork(state);
  s.rack.gpus = [0, 1, 2, 3].map((slot) => ({
    id: `gpu-t2-${slot}`,
    tier: "t2" as const,
    enabled: true,
    slot,
  }));
  s.rack.powerCapacityKW = BALANCE.power.upgradedCapacityKW;
  s.rack.cooling = "crac";
  return s;
}

/** A mid-game economy: live Small flagship (score 50, weight 3), no GPUs. */
function economyState(): GameState {
  let s = withBasicTutorialDone(makeGame(5));
  s = addModel(
    s,
    makeModelRecord(s, "small", "live", { score: 50, userCap: 50_000 }),
  );
  s.cash = 100_000;
  s.day = 10;
  s.users = 10_000;
  s.plansUnlocked = true;
  s.stats.peakUsers = 5_000;
  s.plans.plusUsers = 200;
  s.plans.proUsers = 30;
  s.plans.apiCustomers = 40;
  s.hype = 40;
  return s;
}

describe("plan price, growth, and target formulas", () => {
  it("converts monthly churn to a daily equivalent", () => {
    expect(monthlyToDailyChurn(0.03)).toBeCloseTo(1 - Math.pow(0.97, 1 / 30), 12);
    expect(monthlyToDailyChurn(0.02)).toBeCloseTo(1 - Math.pow(0.98, 1 / 30), 12);
    expect(monthlyToDailyChurn(0)).toBe(0);
  });

  it("applies price elasticity (refPrice / price)^1.5", () => {
    expect(getPriceElasticity(10, 10)).toBe(1);
    expect(getPriceElasticity(20, 10)).toBeCloseTo(Math.pow(0.5, 1.5), 12);
    expect(getPriceElasticity(5, 10)).toBeCloseTo(Math.pow(2, 1.5), 12);
    expect(getPriceElasticity(0, 10)).toBe(Number.POSITIVE_INFINITY);
  });

  it("scales Free growth with the Free message limit", () => {
    const s = economyState();
    expect(getFreeGrowthFactor(s)).toBe(1);
    expect(getFreeGrowthFactor(setPlanLimit(s, "free", 10))).toBe(0.5);
    expect(getFreeGrowthFactor(setPlanLimit(s, "free", 60))).toBe(3);
  });

  it("unlocks Plus at 1,000 users, Pro at 5,000 peak users, API at score 40 and hype 30", () => {
    const s = withBasicTutorialDone(makeGame(5));
    expect(isProUnlocked(s)).toBe(false);
    s.users = 4_999;
    s.stats.peakUsers = 4_999;
    expect(isProUnlocked(s)).toBe(false);
    s.users = 5_000;
    expect(isProUnlocked(s)).toBe(true);
    expect(isPricingUnlocked(s)).toBe(true);
    s.stats.peakUsers = 5_000;
    s.users = 10;
    expect(isProUnlocked(s)).toBe(true);

    const base = withBasicTutorialDone(makeGame(5));
    base.hype = 29;
    const lowHype = addModel(
      base,
      makeModelRecord(base, "small", "live", { score: 45 }),
    );
    expect(isApiUnlocked(lowHype)).toBe(false);
    const capable = fork(lowHype);
    capable.hype = 30;
    expect(isApiUnlocked(capable)).toBe(true);
    expect(isPricingUnlocked(capable)).toBe(true);
    // Sticky once unlocked: later hype drops do not lock the API again.
    const sticky = fork(capable);
    sticky.stats.apiUnlocked = true;
    sticky.hype = 0;
    expect(isApiUnlocked(sticky)).toBe(true);
    const lowScore = addModel(
      base,
      makeModelRecord(base, "small", "live", { score: 39 }),
    );
    lowScore.hype = 90;
    lowScore.stats.apiUnlocked = true;
    expect(isApiUnlocked(lowScore)).toBe(false);
  });

  it("computes Plus/Pro/API targets with elasticity, caps, and gates", () => {
    const s = economyState();
    expect(getPlanTargets(s)).toEqual({
      plus: 10_000 * 0.025,
      pro: 10_000 * 0.004,
      api: 20 + 40 * 2 + 50 * 3,
    });

    // Double the Plus price: fewer users by 0.5^1.5.
    const expensive = fork(s);
    expensive.plans.plusPrice = 20;
    expect(getPlanTargets(expensive).plus).toBeCloseTo(
      250 * Math.pow(0.5, 1.5),
      8,
    );

    // Cheap Plus wins volume, capped at 75% of Free.
    const cheap = fork(s);
    cheap.plans.plusPrice = 1;
    expect(getPlanTargets(cheap).plus).toBeCloseTo(10_000 * 0.75, 8);

    // Pro needs a flagship score of at least 40.
    const weakPro = fork(s);
    weakPro.models[0].score = 39;
    expect(getPlanTargets(weakPro).pro).toBe(0);
    // Pro target also scales with price.
    const cheapPro = fork(s);
    cheapPro.plans.proPrice = 30;
    expect(getPlanTargets(cheapPro).pro).toBeCloseTo(
      40 * Math.pow(2, 1.5),
      8,
    );

    // API is capped by demand: max(20, free users).
    const smallBase = fork(s);
    smallBase.users = 100;
    expect(getPlanTargets(smallBase).api).toBe(100);
    const tiny = fork(s);
    tiny.users = 0;
    expect(getPlanTargets(tiny).api).toBe(Math.max(20, 0));

    // Plus and Pro targets are zero while locked.
    const locked = withBasicTutorialDone(makeGame(5));
    locked.users = 500;
    expect(getPlanTargets(locked)).toEqual({ plus: 0, pro: 0, api: 0 });
  });
});

describe("plan economy: revenue, compute cost, and margins", () => {
  it("computes per-plan revenue, compute demand, and margins", () => {
    const s = economyState();
    const economy = getPlanEconomy(s);
    const weight = getModelTier("small").inferenceWeight;
    const rate = PLAN_ECONOMY.computeCostPerUnitPerDay;
    const fixed = getCity("jakarta").rent;
    const divisor = BALANCE.demand.usersDivisor;

    const freeDemand = (10_000 * weight) / divisor;
    const plusDemand = (200 * 2 * weight) / divisor;
    const proDemand = (30 * 6 * weight) / divisor;
    const apiDemand = (40 * weight) / divisor;
    const totalDemand = freeDemand + plusDemand + proDemand + apiDemand;

    expect(economy.lines.free.computeDemand).toBeCloseTo(freeDemand, 12);
    expect(economy.lines.plus.computeDemand).toBeCloseTo(plusDemand, 12);
    expect(economy.lines.pro.computeDemand).toBeCloseTo(proDemand, 12);
    expect(economy.lines.api.computeDemand).toBeCloseTo(apiDemand, 12);
    expect(economy.totalDemand).toBeCloseTo(totalDemand, 12);

    const plusRevenue = (200 * 10) / 30;
    const proRevenue = (30 * 60) / 30;
    const apiRevenue = 40 * (50_000 * 0.6 + 150_000 * 1.8) / 1_000_000;
    expect(economy.lines.free.dailyRevenue).toBe(0);
    expect(economy.lines.plus.dailyRevenue).toBeCloseTo(plusRevenue, 12);
    expect(economy.lines.pro.dailyRevenue).toBeCloseTo(proRevenue, 12);
    expect(economy.lines.api.dailyRevenue).toBeCloseTo(apiRevenue, 12);
    expect(economy.totalRevenue).toBeCloseTo(
      plusRevenue + proRevenue + apiRevenue,
      12,
    );

    // Real cash: variable cost per compute + fixed rack cost by demand share.
    expect(economy.totalComputeCost).toBeCloseTo(
      fixed + totalDemand * rate,
      10,
    );
    expect(economy.lines.free.dailyComputeCost).toBeCloseTo(
      freeDemand * rate + fixed * (freeDemand / totalDemand),
      10,
    );
    expect(economy.lines.plus.dailyComputeCost).toBeCloseTo(
      plusDemand * rate + fixed * (plusDemand / totalDemand),
      10,
    );
    let marginSum = 0;
    for (const line of Object.values(economy.lines)) {
      expect(line.margin).toBeCloseTo(
        line.dailyRevenue - line.dailyComputeCost,
        12,
      );
      marginSum += line.margin;
    }
    expect(marginSum).toBeCloseTo(economy.totalMargin, 10);
    expect(economy.totalMargin).toBeCloseTo(
      economy.totalRevenue - economy.totalComputeCost,
      10,
    );
  });

  it("gives default prices positive margins but lets cheap Plus lose money", () => {
    const s = economyState();
    const healthy = getPlanEconomy(s);
    expect(healthy.lines.plus.margin).toBeGreaterThan(0);
    expect(healthy.lines.pro.margin).toBeGreaterThan(0);
    expect(healthy.lines.api.margin).toBeGreaterThan(0);

    const cheap = fork(s);
    cheap.plans.plusPrice = 1;
    cheap.plans.plusUsers = 7_500;
    const losing = getPlanEconomy(cheap);
    expect(losing.lines.plus.dailyRevenue).toBeCloseTo(7_500 / 30, 10);
    expect(losing.lines.plus.margin).toBeLessThan(0);
    expect(losing.lines.plus.computeShare).toBeGreaterThan(0.5);
    expect(losing.totalMargin).toBeLessThan(0);

    // The default price with the same volume is profitable.
    const sameVolume = fork(cheap);
    sameVolume.plans.plusPrice = getPlan("plus").defaultPrice;
    expect(getPlanEconomy(sameVolume).lines.plus.margin).toBeGreaterThan(0);
  });

  it("charges fixed cost to Free when there is no demand", () => {
    const s = withBasicTutorialDone(makeGame(5));
    const economy = getPlanEconomy(s);
    expect(economy.totalDemand).toBe(0);
    expect(economy.lines.free.dailyComputeCost).toBe(getCity("jakarta").rent);
    expect(economy.lines.plus.dailyComputeCost).toBe(0);
    expect(economy.totalRevenue).toBe(0);
    expect(economy.totalMargin).toBe(-getCity("jakarta").rent);
  });

  it("drops Free demand (and Free serving cost) with a lower Free limit", () => {
    const s = economyState();
    const base = getPlanEconomy(s);
    const cheap = getPlanEconomy(setPlanLimit(s, "free", 10));
    expect(cheap.lines.free.computeDemand).toBeCloseTo(
      base.lines.free.computeDemand / 2,
      12,
    );
    expect(cheap.servingCost).toBeLessThan(base.servingCost);
    expect(cheap.freeGrowthFactor).toBe(0.5);
  });

  it("switches Pro compute between the flagship and the Free serving model", () => {
    const base = economyState();
    const flagshipModel = base.models[0];
    // A mini from the flagship serves Free at 1/4 the weight.
    const s = addModel(
      base,
      makeModelRecord(base, "small", "mini", {
        score: 40,
        inferenceWeight: flagshipModel.inferenceWeight / 4,
        distilledFrom: flagshipModel.id,
        userCap: 20_000,
      }),
    );
    const flagship = getPlanEconomy(s);
    const onFree = getPlanEconomy(setProFlagship(s, false));
    expect(flagship.lines.pro.computeDemand).toBeCloseTo(30 * 6 * 3 / 2000, 12);
    expect(onFree.lines.pro.computeDemand).toBeCloseTo(
      flagship.lines.pro.computeDemand / 4,
      12,
    );
    expect(setApiPrice(s, "input", 1.2).plans.apiInputPrice).toBe(1.2);
    expect(setApiPrice(s, "input", 999).plans.apiInputPrice).toBe(10);
  });

  it("deducts revenue minus real compute cost in tick, and cheap Plus loses cash while growing", () => {
    const s = healthyRack(economyState());
    s.users = 1_000;
    s.plansUnlocked = true;
    s.stats.peakUsers = 1_000;
    s.plans.plusPrice = 1;
    // Cheap pricing wins volume: 75% of Free at max paid share.
    s.plans.plusUsers = 750;
    s.plans.proUsers = 0;
    s.plans.apiCustomers = 0;
    s.hype = 20;

    const metrics = getMetrics(s);
    const fixed = getDailyCosts(s).total;
    expect(metrics.overloaded).toBe(false);
    expect(metrics.dailyRevenue).toBeCloseTo(25, 10);
    expect(metrics.dailyComputeCost).toBeCloseTo(
      (getPlanEconomy(s).totalComputeCost - fixed),
      10,
    );
    expect(metrics.netPerDay).toBeLessThan(0);

    const next = tick(s);
    expect(next.cash).toBeCloseTo(
      s.cash - fixed - metrics.dailyComputeCost + metrics.dailyRevenue,
      2,
    );
    expect(next.cash).toBeLessThan(s.cash);
    expect(next.users).toBeGreaterThan(s.users);
    expect(getPlanEconomy(next).lines.plus.margin).toBeLessThan(0);
  });

  it("pays default-priced plans cash in tick", () => {
    const base = healthyRack(economyState());
    base.users = 500;
    base.plans.plusUsers = 200;
    base.plans.proUsers = 30;
    base.plans.apiCustomers = 60;
    const metrics = getMetrics(base);
    expect(metrics.overloaded).toBe(false);
    expect(metrics.netPerDay).toBeGreaterThan(0);
    expect(metrics.dailyRevenue).toBeGreaterThan(metrics.dailyCost);
    const next = tick(base);
    expect(next.cash).toBeCloseTo(
      base.cash - metrics.dailyCost - metrics.dailyComputeCost + metrics.dailyRevenue,
      2,
    );
    expect(next.cash).toBeGreaterThan(base.cash);
  });
});

describe("paid plan tick behavior", () => {
  it("converges new paid users at the conversion speed", () => {
    const s = healthyRack(economyState());
    s.users = 1_000;
    s.plans.plusUsers = 0;
    s.hype = 20;
    const next = tick(s);
    expect(getMetrics(s).overloaded).toBe(false);
    // Paid plans see the users from after today's growth step.
    const target = next.users * PLAN_ECONOMY.plusShare;
    const moved = target * PLAN_ECONOMY.conversionSpeedPerDay;
    const churn = monthlyToDailyChurn(PLAN_ECONOMY.plusMonthlyChurn);
    // No latency churn: inference is not overloaded.
    expect(next.plans.plusUsers).toBeCloseTo(moved * (1 - churn), 6);
    expect(next.plans.plusUsers).toBeLessThan(target);
  });

  it("loses paid users to latency churn while inference is overloaded", () => {
    const base = withBasicTutorialDone(makeGame(7));
    let s = base;
    s = addModel(
      s,
      makeModelRecord(s, "nano", "live", { score: 45, userCap: 5_000 }),
    );
    s.plansUnlocked = true;
    s.stats.peakUsers = 5_000;
    s.users = 3_000;
    s.plans.plusUsers = 100;
    s.plans.proUsers = 10;
    s.plans.apiCustomers = 20;
    s.hype = 40;
    // No GPU installed: 0 inference capacity, so demand overloads it.
    const before = getMetrics(s);
    expect(before.overloaded).toBe(true);
    expect(before.inferenceCompute).toBe(0);

    const next = tick(s);
    expect(next.users).toBeCloseTo(3_000 * 0.97, 8);
    expect(next.overloadStreak).toBe(1);
    // Plus dropped by latency churn on top of its conversion step (the target
    // uses the users left after today's 3% overload churn).
    const target = next.users * PLAN_ECONOMY.plusShare;
    const moved = (target - 100) * PLAN_ECONOMY.conversionSpeedPerDay;
    const churn = monthlyToDailyChurn(PLAN_ECONOMY.plusMonthlyChurn);
    expect(next.plans.plusUsers).toBeCloseTo(
      (100 + moved) * (1 - churn) * 0.97,
      6,
    );
  });

  it("churns API customers 10%/day after 3+ days above 90% utilization", () => {
    function apiState(users: number, userCap: number): GameState {
      let s = withBasicTutorialDone(makeGame(9));
      s = addModel(
        s,
        makeModelRecord(s, "nano", "live", { score: 45, userCap }),
      );
      s.rack.gpus.push({
        id: "gpu-test-1",
        tier: "t1",
        enabled: true,
        slot: 0,
      });
      s.users = users;
      s.plansUnlocked = true;
      s.stats.peakUsers = 2_000;
      s.stats.apiUnlocked = true;
      s.hype = 30;
      s.plans.apiCustomers = 100;
      s.plans.plusUsers = 0;
      s.plans.proUsers = 0;
      s.cash = 100_000;
      return s;
    }

    // Users sit at their cap, so only API growth moves demand. Utilization
    // stays above 90% but below 100% for three days.
    const s = apiState(1_800, 1_800);
    const utilization = getMetrics(s).utilization;
    expect(utilization).toBeGreaterThan(0.9);
    expect(utilization).toBeLessThan(1);

    const daily = PLAN_ECONOMY.api.reliabilityChurn;
    const d1 = tick(s);
    expect(d1.plans.apiOverloadStreak).toBe(1);
    const d2 = tick(d1);
    expect(d2.plans.apiOverloadStreak).toBe(2);

    // Day 3: move toward target, then the 10% reliability churn lands.
    const target3 = getPlanTargets(d2).api;
    const mult = 0.5 + d2.hype * 0.01;
    const moved =
      d2.plans.apiCustomers +
      (target3 - d2.plans.apiCustomers) * PLAN_ECONOMY.conversionSpeedPerDay * mult;
    const d3 = tick(d2);
    expect(d3.plans.apiOverloadStreak).toBe(3);
    expect(d3.plans.apiCustomers).toBeCloseTo(moved * (1 - daily), 6);
    expect(d3.plans.apiCustomers).toBeLessThan(d2.plans.apiCustomers);

    // Below 90% utilization the streak resets and nobody churns for reliability.
    const calm = apiState(1_500, 1_500);
    calm.plans.apiCustomers = 20;
    calm.hype = 60;
    expect(getMetrics(calm).utilization).toBeLessThanOrEqual(0.9);
    const c1 = tick(calm);
    expect(c1.plans.apiOverloadStreak).toBe(0);
    expect(c1.plans.apiCustomers).toBeGreaterThan(calm.plans.apiCustomers);
  });

  it("caps user growth for a model at its userCap", () => {
    const s = economyState();
    const cap = getUserCap(50, getCity("jakarta").market);
    expect(s.models[0].userCap).toBe(50_000);
    s.users = 50_000;
    const next = tick(s);
    expect(next.users).toBeLessThanOrEqual(50_000);
    expect(cap).toBeGreaterThan(0);
  });
});
