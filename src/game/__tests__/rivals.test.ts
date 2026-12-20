import { describe, expect, it } from "vitest";
import { COMPETITORS, getCompetitor } from "../../data/competitors";
import { RIVALS } from "../../data/m3";
import {
  buyDataCenter,
  deprecateModel,
  getLiveModel,
  getMetrics,
  getOpenWeightsGrowthFactor,
  getOpenWeightsWave,
  getPriceWar,
  getPriceWarConversionFactor,
  getPriceWarPriceFactor,
  getRegionGrowthFactor,
  getRivalActivityFactor,
  matchPriceWar,
  processRivalAction,
  resolvePoach,
  shipOpenWeights,
  tick,
  type GameState,
  type NewsItem,
  type RivalActionType,
} from "../index";
import {
  addModel,
  fork,
  makeGame,
  makeModelRecord,
  withBasicTutorialDone,
} from "./testUtils";

function setup(seed: number, staffTraits: string[] = []): GameState {
  let s = fork(makeGame(seed));
  s = withBasicTutorialDone(s);
  s.cash = 500_000;
  s.users = 10_000;
  s.hype = 50;
  s.trust = 50;
  s.stats.releases = 1;
  s.models = [
    {
      ...makeModelRecord(s, "nano", "live", {
        score: 20,
        userCap: 1_000_000,
      }),
      id: "player-live",
    },
  ];
  s.staff = [
    {
      id: "staff-1",
      role: "researcher",
      quality: 1,
      traits: staffTraits as GameState["staff"][number]["traits"],
      salary: 120,
      hiredDay: 0,
      effectMultiplier: 1,
    },
  ];
  return s;
}

/** Run one rival action on a fresh state and return the resulting state. */
function runAction(seed: number, staffTraits: string[] = []): GameState {
  const s = setup(seed, staffTraits);
  processRivalAction(s, COMPETITORS[0].id);
  return s;
}

function findAction(
  type: RivalActionType,
  options: { staffTraits?: string[]; setup?: (s: GameState) => void } = {},
): { seed: number; state: GameState; news: NewsItem } {
  for (let seed = 1; seed <= 400; seed += 1) {
    const s = setup(seed, options.staffTraits ?? []);
    options.setup?.(s);
    const result = processRivalAction(s, COMPETITORS[0].id);
    const news = s.news[s.news.length - 1];
    if (result === type && news?.type === type) {
      return { seed, state: s, news };
    }
  }
  throw new Error(`No seed produced rival action ${type}`);
}

describe("rival activity", () => {
  it("scales rival activity with the player's lab stage", () => {
    const expected: [GameState["stage"], number][] = [
      ["garage", 0.25],
      ["startup", 0.5],
      ["scaleUp", 0.8],
      ["frontier", 1.0],
      ["ipo", 1.2],
    ];
    for (const [stage, factor] of expected) {
      const s = fork(makeGame(1));
      s.stage = stage;
      expect(getRivalActivityFactor(s)).toBe(factor);
    }
  });

  it("schedules initial actions for all seven rivals through the event queue", () => {
    const s = makeGame(2);
    const events = s.events.filter((event) => event.type === "rival_action");
    expect(events).toHaveLength(COMPETITORS.length);
    expect(new Set(events.map((event) => event.labId)).size).toBe(7);
    expect(s.news).toEqual([]);
  });

  it("defers same-day rival actions while an incident freezes the world", () => {
    const s = setup(3, ["poachable"]);
    // A huge gap makes the daily incident roll certain.
    s.models[0].gap = 1_000;
    s.pendingIncident = null;
    s.pendingPoach = null;
    s.stats.rivalActions = 0;
    s.day = 0;
    s.events = [
      { id: 100, day: 1, type: "incident_check" },
      { id: 101, day: 1, type: "rival_action", labId: COMPETITORS[0].id },
    ];
    s.nextEventId = 102;

    const next = tick(s);
    expect(next.day).toBe(1);
    expect(next.pendingIncident).not.toBeNull();
    expect(next.stats.rivalActions).toBe(0);
    expect(next.news.filter((item) => item.labId)).toHaveLength(0);
    const deferred = next.events.filter((event) => event.type === "rival_action");
    expect(deferred).toHaveLength(1);
    expect(deferred[0].day).toBe(2);

    // A direct rival action also waits while the incident dialog is open.
    expect(processRivalAction(next, COMPETITORS[0].id)).toBeNull();
  });
});

describe("rival actions and counter-plays", () => {
  it("reaches every rival action type from the seeded queue action", () => {
    const seen = new Set<RivalActionType>();
    for (let seed = 1; seed <= 300; seed += 1) {
      const s = runAction(seed, ["poachable"]);
      const news = s.news[s.news.length - 1];
      if (news) {
        seen.add(news.type as RivalActionType);
        expect(s.stats.rivalActions).toBe(1);
        expect(s.news.length).toBeLessThanOrEqual(RIVALS.maxNews);
      }
    }
    expect(seen).toEqual(
      new Set(["release", "priceCut", "openDc", "poach", "openWeights"]),
    );
  });

  it("release jumps the rival score 10–25; passing the player costs −5 hype", () => {
    const passedExample = findAction("release", {
      setup: (s) => {
        s.hype = 50;
        s.competitors = s.competitors.map((competitor, index) =>
          index === 0
            ? { ...competitor, score: 15 }
            : competitor,
        );
        s.models[0].score = 20;
        s.stats.rivalPassedPlayer = false;
      },
    });
    const passedState = passedExample.state;
    const competitor = passedState.competitors.find(
      (item) => item.id === passedExample.news.labId,
    )!;
    const delta = competitor.score - 15;
    expect(delta).toBeGreaterThanOrEqual(RIVALS.releaseJumpMin - 1e-9);
    expect(delta).toBeLessThanOrEqual(RIVALS.releaseJumpMax + 1e-9);
    expect(Number(passedExample.news.params?.passed)).toBe(1);
    if (Number(passedExample.news.params?.passed) === 1) {
      expect(passedState.hype).toBeCloseTo(50 - RIVALS.passHypePenalty, 10);
      expect(passedState.stats.rivalPassedPlayer).toBe(true);
    }

    // A release that does not pass the player leaves hype alone.
    const nonPass = findAction("release", {
      setup: (s) => {
        s.hype = 50;
        s.competitors = s.competitors.map((competitor, index) =>
          index === 0 ? { ...competitor, score: 0 } : competitor,
        );
        s.models[0].score = 90;
      },
    });
    expect(Number(nonPass.news.params?.passed)).toBe(0);
    expect(nonPass.state.hype).toBeCloseTo(50, 10);
    expect(nonPass.state.stats.rivalPassedPlayer).toBe(false);
  });

  it("price cut lowers conversion 20%; matching trades margin for full conversion", () => {
    const example = findAction("priceCut");
    const s = example.state;
    const war = s.priceWars.find((item) => item.id === example.news.refId)!;
    expect(war).toBeDefined();
    const plan = war.segment;
    expect(plan).toBe(getCompetitor(COMPETITORS[0].id)!.focus);
    expect(war.cutPct).toBe(RIVALS.priceCut.conversionLoss);
    expect(war.daysLeft).toBe(RIVALS.priceCut.days);

    // Unmatched: conversion factor 0.8 on that plan only.
    expect(getPriceWarConversionFactor(s, plan)).toBeCloseTo(0.8, 12);
    expect(getPriceWarPriceFactor(s, plan)).toBe(1);
    for (const other of ["plus", "pro", "api"] as const) {
      if (other !== plan) {
        expect(getPriceWarConversionFactor(s, other)).toBe(1);
        expect(getPriceWarPriceFactor(s, other)).toBe(1);
      }
    }

    const matched = matchPriceWar(s, war.id);
    expect(matched.stats.priceWarsMatched).toBe(1);
    expect(getPriceWarConversionFactor(matched, plan)).toBe(1);
    expect(getPriceWarPriceFactor(matched, plan)).toBeCloseTo(
      RIVALS.priceCut.matchPriceFactor,
      12,
    );
    expect(getPriceWar(matched, war.id)?.matched).toBe(true);
    // Matching again is a no-op.
    expect(matchPriceWar(matched, war.id)).toBe(matched);

    // Holding keeps the conversion loss and no price cut.
    expect(getPriceWarPriceFactor(s, plan)).toBe(1);
    expect(getPriceWarConversionFactor(s, plan)).toBeLessThan(1);
  });

  it("rival data center slows regional growth; your own DC there answers it", () => {
    const example = findAction("openDc");
    const s = example.state;
    const regionId = example.news.regionId!;
    expect(regionId).toBeDefined();
    expect(s.rivalDcs.some((dc) => dc.regionId === regionId)).toBe(true);
    const penalized = getRegionGrowthFactor(s);
    expect(penalized).toBeLessThan(1);

    s.cash = 100_000;
    const answered = buyDataCenter(s, regionId);
    expect(answered.regions.find((region) => region.id === regionId)?.dataCenter).not.toBeNull();
    expect(getRegionGrowthFactor(answered)).toBeGreaterThan(1);
    expect(getRegionGrowthFactor(answered)).toBeGreaterThan(penalized);
  });

  it("poach targets poachable staff first; matching costs salary and 5% morale, losing hurts", () => {
    // With a poachable staff present, every poach must target that person.
    let sawPoach = false;
    for (let seed = 1; seed <= 400 && !sawPoach; seed += 1) {
      const s = setup(seed, ["poachable"]);
      s.staff.push({
        ...s.staff[0],
        id: "staff-2",
        traits: [],
        salary: 120,
      });
      processRivalAction(s, COMPETITORS[0].id);
      if (s.pendingPoach) {
        sawPoach = true;
        expect(s.pendingPoach.staffId).toBe("staff-1");
        expect(s.stats.poachAttempts).toBe(1);
        expect(s.pendingPoach.offeredSalary).toBe(Math.round(120 * 1.3));
      }
    }
    expect(sawPoach).toBe(true);

    const example = findAction("poach");
    const s = example.state;
    const pending = s.pendingPoach!;
    expect(pending).not.toBeNull();
    const target = s.staff.find((member) => member.id === pending.staffId)!;
    expect(pending.offeredSalary).toBe(Math.round(target.salary * 1.3));

    // Match: keep the staff, pay +30%, and take a permanent 5% morale hit.
    const matched = resolvePoach(s, true);
    expect(matched.pendingPoach).toBeNull();
    const kept = matched.staff.find((member) => member.id === pending.staffId)!;
    expect(kept.salary).toBe(pending.offeredSalary);
    expect(kept.effectMultiplier).toBeCloseTo(0.95, 12);
    expect(matched.staff).toHaveLength(s.staff.length);
    expect(matched.stats.poachesMatched).toBe(1);
    expect(matched.stats.staffPoached).toBe(0);

    // Lose: the staff member and their effect are gone mid-run.
    const lost = resolvePoach(s, false);
    expect(lost.pendingPoach).toBeNull();
    expect(lost.staff.find((member) => member.id === pending.staffId)).toBeUndefined();
    expect(lost.staff).toHaveLength(s.staff.length - 1);
    expect(lost.stats.staffPoached).toBe(1);
    expect(resolvePoach(lost, true)).toBe(lost);
  });

  it("open weights cuts hype 10 and Free growth 10%; shipping your own answers it", () => {
    const example = findAction("openWeights", {
      setup: (s) => {
        s.hype = 50;
        s.trust = 50;
      },
    });
    const s = example.state;
    const wave = getOpenWeightsWave(s, example.news.refId)!;
    expect(wave).toBeDefined();
    expect(wave.daysLeft).toBe(RIVALS.openWeights.days);
    expect(wave.growthPenalty).toBe(RIVALS.openWeights.freeGrowthPenalty);
    expect(s.hype).toBeCloseTo(50 - RIVALS.openWeights.hypePenalty, 10);
    expect(s.hype).toBeCloseTo(40, 10);
    expect(getOpenWeightsGrowthFactor(s)).toBeCloseTo(
      1 - RIVALS.openWeights.freeGrowthPenalty,
      12,
    );

    const shipped = shipOpenWeights(s, wave.id);
    expect(shipped.stats.openWeightsShipped).toBe(1);
    expect(getOpenWeightsWave(shipped, wave.id)).toBeUndefined();
    expect(getOpenWeightsGrowthFactor(shipped)).toBe(1);
    expect(shipped.trust).toBeCloseTo(s.trust + RIVALS.openWeights.shipTrustGain, 10);
    expect(shipped.hype).toBeCloseTo(s.hype + RIVALS.openWeights.shipHypeGain, 10);
    // Shipping an expired wave is a no-op.
    expect(shipOpenWeights(shipped, wave.id)).toBe(shipped);
  });

  it("open-weights waves and price wars expire on their own", () => {
    const example = findAction("openWeights");
    const s = fork(example.state);
    s.events = [];
    s.pendingIncident = null;
    s.pendingPoach = null;
    s.tutorial.disabled = true;
    let current = s;
    for (let day = 0; day < RIVALS.openWeights.days; day += 1) {
      const before = getOpenWeightsGrowthFactor(current);
      expect(before).toBeLessThan(1);
      current = tick(current);
    }
    expect(current.openWeightsWaves).toHaveLength(0);
    expect(getOpenWeightsGrowthFactor(current)).toBe(1);

    const warExample = findAction("priceCut");
    const w = fork(warExample.state);
    w.events = [];
    w.pendingIncident = null;
    w.pendingPoach = null;
    w.tutorial.disabled = true;
    let warState = w;
    for (let day = 0; day < RIVALS.priceCut.days; day += 1) {
      warState = tick(warState);
    }
    expect(warState.priceWars).toHaveLength(0);
  });

  it("every news item carries a counter-play hook (refId, region, or action target)", () => {
    const counterTypes = new Set<RivalActionType>([
      "release",
      "priceCut",
      "openDc",
      "poach",
      "openWeights",
    ]);
    for (let seed = 1; seed <= 80; seed += 1) {
      const s = runAction(seed, ["poachable"]);
      for (const item of s.news) {
        expect(counterTypes.has(item.type as RivalActionType)).toBe(true);
        if (item.type === "priceCut" || item.type === "openWeights") {
          expect(item.refId).toBeTruthy();
        }
        if (item.type === "openDc") {
          expect(item.regionId).toBeTruthy();
        }
        if (item.type === "poach") {
          expect(s.stats.poachAttempts).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("model lifecycle: retire dialog and effects", () => {
  it("retires an idle non-flagship model for −5 trust and frees its compute drain", () => {
    let s = makeGame(20);
    s.cash = 100_000;
    s = addModel(s, makeModelRecord(s, "nano", "live", { score: 25, id: "flagship" }));
    s = addModel(
      s,
      makeModelRecord(s, "nano", "retired", {
        score: 20,
        id: "old-nano",
        servedFree: false,
      }),
    );
    expect(getLiveModel(s)?.id).toBe("flagship");
    const drainBefore = getMetrics(s).drain;
    expect(drainBefore).toBeGreaterThan(0);

    const trustBefore = s.trust;
    const usersBefore = s.users;
    const retired = deprecateModel(s, "old-nano");
    expect(retired.models.find((model) => model.id === "old-nano")?.deprecated).toBe(true);
    expect(retired.models.find((model) => model.id === "old-nano")?.deprecatedDay).toBe(
      retired.day,
    );
    expect(retired.trust).toBeCloseTo(trustBefore - 5, 10);
    expect(retired.users).toBeCloseTo(usersBefore, 10); // never served Free
    expect(getMetrics(retired).drain).toBeCloseTo(0, 10);
    // Flagship cannot be retired.
    expect(deprecateModel(s, "flagship")).toBe(s);
  });

  it("one-time 5% churn applies only to a model that served Free, after reassignment", () => {
    let s = makeGame(21);
    s.cash = 100_000;
    s.users = 2_000;
    s = addModel(s, makeModelRecord(s, "nano", "live", { score: 25, id: "flagship" }));
    s = addModel(
      s,
      makeModelRecord(s, "nano", "retired", {
        score: 20,
        id: "old-nano",
        servedFree: true,
      }),
    );
    s = addModel(s, makeModelRecord(s, "nano", "mini", { score: 18, id: "mini" }));
    s.freeServingModelId = "old-nano";
    // Serving Free: cannot retire until reassigned.
    expect(deprecateModel(s, "old-nano")).toBe(s);
    const reassigned = fork(s);
    reassigned.freeServingModelId = "mini";
    const trustBefore = reassigned.trust;
    const usersBefore = reassigned.users;
    const retired = deprecateModel(reassigned, "old-nano");
    expect(retired.users).toBeCloseTo(usersBefore * 0.95, 10);
    expect(retired.trust).toBeCloseTo(trustBefore - 5, 10);
    // Retiring it again is a no-op; the mini still serves Free.
    expect(deprecateModel(retired, "old-nano")).toBe(retired);
    expect(retired.freeServingModelId).toBe("mini");
  });
});
