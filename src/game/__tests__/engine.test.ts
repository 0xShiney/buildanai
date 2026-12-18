import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import { getCity } from "../../data/cities";
import {
  acquireDataset,
  buyGpu,
  createNewGameState,
  getBlockingModal,
  getDailyCosts,
  getLiveModel,
  getMetrics,
  getRawCompute,
  getRunwayDaysFrom,
  getTemperatureC,
  getTotalKW,
  getUserCap,
  installGpu,
  isPanelUnlocked,
  resolveDecision,
  setBreaker,
  startTraining,
  tick,
  toggleGpu,
  uninstallGpu,
  upgradeCooling,
  upgradePower,
  type GameState,
} from "../index";
import { fork, makeGame } from "./testUtils";

function richGame(cityId = "jakarta"): GameState {
  const s = makeGame(11, cityId);
  return { ...s, cash: 80_000 };
}

describe("new game and deterministic engine", () => {
  it("starts with $20,000, one T1 in inventory, and the install tutorial step", () => {
    const state = createNewGameState({
      name: "Nusa Labs",
      logo: { shape: "hexagon", icon: "brain", color: "#A3E635" },
      cityId: "jakarta",
      seed: 7,
    });
    const metrics = getMetrics(state);

    expect(state.cash).toBe(20_000);
    expect(state.day).toBe(0);
    expect(state.rack.inventory).toEqual(["t1"]);
    expect(state.rack.gpus).toHaveLength(0);
    expect(state.rack.powerCapacityKW).toBe(2.0);
    expect(state.rack.cooling).toBe("fan");
    expect(state.rack.breakerOn).toBe(true);
    expect(state.users).toBe(0);
    expect(state.models).toEqual([]);
    expect(state.tutorial.active).toBe("install");
    expect(metrics.effectiveCompute).toBe(0);
    expect(metrics.dailyCost).toBeCloseTo(50, 10);
    expect(metrics.runwayDays).toBeCloseTo(20_000 / 50, 8);
    expect(isPanelUnlocked(state, "hq")).toBe(true);
    expect(isPanelUnlocked(state, "data")).toBe(false);
    expect(isPanelUnlocked(state, "training")).toBe(false);
    expect(isPanelUnlocked(state, "models")).toBe(false);
  });

  it("tick is pure and identical seeds replay identically", () => {
    const runOnce = (): GameState => {
      let s = makeGame(1234);
      s = buyGpu(s, "t2");
      s = buyGpu(s, "t2");
      s = installGpu(s);
      s = installGpu(s);
      s = installGpu(s);
      s = acquireDataset(s, "web");
      s = startTraining(s, "nano", "web");
      for (let i = 0; i < 200 && s.models.length === 0; i += 1) {
        if (s.activeRun?.pendingDecision) {
          const kind = s.activeRun.pendingDecision.kind;
          s = resolveDecision(s, kind === "lossSpike" ? "rollback" : "clean");
        }
        s = tick(s);
      }
      return s;
    };

    const input = makeGame(99);
    const snapshot = fork(input);
    const firstTick = tick(input);
    expect(input).toEqual(snapshot);
    expect(firstTick).not.toBe(input);

    const a = runOnce();
    const b = runOnce();
    expect(a).toEqual(b);
    expect(a.models).toHaveLength(1);
    expect(a.rngCounter).toBe(b.rngCounter);
    expect(a.rngCounter).toBeGreaterThan(0);
  });

  it("returns the same object while a training decision is pending", () => {
    let s = makeGame(5);
    s = installGpu(s);
    s = acquireDataset(s, "web");
    s = startTraining(s, "nano", "web");
    const pending = fork(s);
    pending.activeRun!.pendingDecision = { index: 0, kind: "lossSpike" };
    pending.activeRun!.decisionsTriggered = 1;
    pending.events = pending.events.filter((e) => e.type !== "training_decision");

    const after = tick(pending);
    expect(after).toBe(pending);
    expect(after.day).toBe(pending.day);
  });
});

describe("rack, power, and daily costs", () => {
  it("installs the starter GPU, unlocks Data, and starts the data tip", () => {
    let s = makeGame();
    s = installGpu(s);
    const metrics = getMetrics(s);

    expect(s.rack.inventory).toHaveLength(0);
    expect(s.rack.gpus).toHaveLength(1);
    expect(s.rack.gpus[0].tier).toBe("t1");
    expect(s.rack.gpus[0].enabled).toBe(true);
    expect(metrics.rawCompute).toBe(1);
    expect(metrics.effectiveCompute).toBe(1);
    expect(metrics.totalKW).toBeCloseTo(0.35, 10);
    expect(metrics.temperatureC).toBeCloseTo(30 + 0.35 * 30, 10);
    expect(s.stats.installs).toBe(1);
    expect(s.tutorial.active).toBe("data");
    expect(s.tutorial.completed).toContain("install");
    expect(isPanelUnlocked(s, "data")).toBe(true);
  });

  it("charges rent + totalKW × 24 × tariff every tick", () => {
    let s = makeGame(1, "jakarta");
    s = installGpu(s);
    const cost = getDailyCosts(s);
    expect(cost.rent).toBe(50);
    expect(cost.electricity).toBeCloseTo(0.84, 10);
    expect(cost.total).toBeCloseTo(50.84, 10);

    const next = tick(s);
    expect(next.day).toBe(1);
    expect(next.cash).toBeCloseTo(20_000 - 50.84, 2);

    const sf = buyGpu(installGpu(makeGame(1, "san-francisco")), "t2");
    const sfInstalled = installGpu(sf);
    expect(getMetrics(sfInstalled).dailyCost).toBeCloseTo(
      140 + 0.95 * 24 * 0.25,
      10,
    );
  });

  it("turning a GPU off removes load, compute, heat, and power cost", () => {
    let s = makeGame();
    s = installGpu(s);
    const gpuId = s.rack.gpus[0].id;
    s = toggleGpu(s, gpuId);
    const metrics = getMetrics(s);

    expect(s.rack.gpus[0].enabled).toBe(false);
    expect(metrics.rawCompute).toBe(0);
    expect(metrics.effectiveCompute).toBe(0);
    expect(metrics.totalKW).toBe(0);
    expect(metrics.temperatureC).toBe(30);
    expect(metrics.dailyCost).toBe(50);
  });

  it("trips the breaker above 2.0 kW, blocks reset while overloaded, and recovers after shedding load", () => {
    let s = richGame();
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = installGpu(s); // T1
    s = installGpu(s); // T2
    s = installGpu(s); // T2
    expect(getTotalKW(s)).toBeCloseTo(1.55, 10);
    expect(s.rack.breakerTripped).toBe(false);

    s = installGpu(s); // third T2: 2.15 kW
    expect(getTotalKW(s)).toBeCloseTo(2.15, 10);
    expect(s.rack.breakerTripped).toBe(true);
    expect(s.rack.breakerOn).toBe(false);
    expect(getMetrics(s).effectiveCompute).toBe(0);
    expect(getMetrics(s).canResetBreaker).toBe(false);

    const tripped = s;
    expect(setBreaker(tripped, true)).toBe(tripped);
    expect(getTemperatureC(s)).toBeCloseTo(30 + 2.15 * 30, 10);

    // Shed one T2 → 1.55 kW. The breaker stays tripped until flipped back on.
    s = toggleGpu(s, s.rack.gpus[1].id);
    expect(getTotalKW(s)).toBeCloseTo(1.55, 10);
    expect(s.rack.breakerTripped).toBe(true);
    expect(s.rack.breakerOn).toBe(false);
    expect(getMetrics(s).effectiveCompute).toBe(0);
    expect(getMetrics(s).canResetBreaker).toBe(true);

    s = setBreaker(s, true);
    expect(s.rack.breakerOn).toBe(true);
    expect(s.rack.breakerTripped).toBe(false);
    expect(getMetrics(s).effectiveCompute).toBeCloseTo(1 + 2 * 3.5, 10);
    expect(s.tutorial.completed).toContain("breaker");
    expect(s.tutorial.active).toBe("data");
  });

  it("recovers from a breaker trip after upgrading power, with throttling above 80°C", () => {
    let s = richGame();
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = installGpu(s);
    s = installGpu(s);
    s = installGpu(s);
    s = installGpu(s);
    expect(s.rack.breakerTripped).toBe(true);
    expect(getTemperatureC(s)).toBeCloseTo(94.5, 10);

    s = upgradePower(s);
    expect(s.rack.powerCapacityKW).toBe(4.0);
    expect(s.cash).toBe(63_000); // 80,000 − 3 × 5,000 − 2,000
    expect(s.rack.breakerTripped).toBe(true);
    expect(getMetrics(s).canResetBreaker).toBe(true);

    s = setBreaker(s, true);
    const throttled = getMetrics(s);
    expect(throttled.throttled).toBe(true);
    expect(throttled.rawCompute).toBeCloseTo(1 + 3 * 3.5, 10);
    expect(throttled.effectiveCompute).toBeCloseTo((1 + 3 * 3.5) * 0.6, 10);

    s = upgradeCooling(s);
    expect(s.rack.cooling).toBe("crac");
    expect(s.cash).toBe(60_000); // 63,000 − 3,000
    const cooled = getMetrics(s);
    expect(cooled.temperatureC).toBeCloseTo(30 + 2.15 * 18, 10);
    expect(cooled.throttled).toBe(false);
    expect(cooled.effectiveCompute).toBeCloseTo(1 + 3 * 3.5, 10);

    // Upgrades are one-time only.
    expect(upgradePower(s)).toBe(s);
    expect(upgradeCooling(s)).toBe(s);
  });

  it("shuts the rack down at 95°C and recovers only after load or cooling changes", () => {
    let s = richGame("dubai");
    s = upgradePower(s);
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = installGpu(s); // T1
    s = installGpu(s); // T2
    s = installGpu(s); // T2
    s = installGpu(s); // T2 → 2.15 kW
    // Dubai ambient 35 + 2.15 × 30 = 99.5°C
    expect(getTemperatureC(s)).toBeCloseTo(99.5, 10);
    expect(s.rack.rackShutdown).toBe(true);
    expect(getMetrics(s).effectiveCompute).toBe(0);
    expect(s.rack.breakerTripped).toBe(false);

    // Ticking does not cool the rack by itself.
    s = tick(s);
    expect(s.rack.rackShutdown).toBe(true);

    // Shed one T2: 35 + 1.55 × 30 = 81.5°C. Shutdown clears, throttle stays.
    s = toggleGpu(s, s.rack.gpus[1].id);
    expect(s.rack.rackShutdown).toBe(false);
    const warm = getMetrics(s);
    expect(warm.temperatureC).toBeCloseTo(81.5, 10);
    expect(warm.throttled).toBe(true);
    expect(warm.effectiveCompute).toBeCloseTo((1 + 2 * 3.5) * 0.6, 10);

    // CRAC brings 81.5°C down to 35 + 1.55 × 18 = 62.9°C.
    s = upgradeCooling(s);
    expect(getMetrics(s).throttled).toBe(false);
    expect(getMetrics(s).effectiveCompute).toBeCloseTo(8, 10);
  });

  it("uninstalling returns a GPU to inventory and updates load", () => {
    let s = richGame();
    s = buyGpu(s, "t2");
    s = installGpu(s);
    s = installGpu(s);
    expect(getRawCompute(s)).toBeCloseTo(4.5, 10);
    const t2Id = s.rack.gpus.find((g) => g.tier === "t2")!.id;

    s = uninstallGpu(s, t2Id);
    expect(s.rack.gpus).toHaveLength(1);
    expect(s.rack.inventory).toContain("t2");
    expect(getRawCompute(s)).toBe(1);
    expect(getTemperatureC(s)).toBeCloseTo(30 + 0.35 * 30, 10);
  });

  it("enforces cash in the shop and the four-slot limit on installs", () => {
    let s = makeGame();
    s = buyGpu(s, "t2");
    expect(s.cash).toBe(15_000);
    s = buyGpu(s, "t2");
    expect(s.cash).toBe(10_000);
    s = buyGpu(s, "t2");
    expect(s.cash).toBe(5_000);
    expect(s.rack.inventory).toHaveLength(4);

    // Spare cards can sit in inventory, so a player can replace an old card.
    const extra = buyGpu({ ...fork(s), cash: 10_000 }, "t2");
    expect(extra.rack.inventory).toHaveLength(5);

    // Only four GPUs can be installed at once; extras stay in inventory.
    let rack = { ...fork(extra), cash: 50_000 }; // 5 cards in inventory
    for (let i = 0; i < 5; i += 1) rack = installGpu(rack);
    expect(rack.rack.gpus).toHaveLength(4);
    expect(rack.rack.inventory).toHaveLength(1);
    expect(installGpu(rack)).toBe(rack);

    const broke = { ...makeGame(), cash: 100 };
    expect(buyGpu(broke, "t2")).toBe(broke);
  });

  it("computes runway from cash and daily burn, red threshold data at 30 days", () => {
    expect(getRunwayDaysFrom(20_000, -50)).toBeCloseTo(400, 10);
    expect(getRunwayDaysFrom(1_500, -50)).toBeCloseTo(30, 10);
    expect(getRunwayDaysFrom(1_499, -50)).toBeLessThan(30);
    expect(getRunwayDaysFrom(20_000, 0)).toBe(Number.POSITIVE_INFINITY);
    expect(BALANCE.cooling.cracK).toBeLessThan(BALANCE.cooling.fanK);
  });
});

describe("city data", () => {
  it("matches the design table for all 13 cities", () => {
    const expected = {
      jakarta: [0.1, 50, 30, 1.2],
      singapura: [0.22, 110, 29, 1.2],
      shenzhen: [0.09, 60, 27, 1.2],
      bangalore: [0.09, 45, 27, 1.2],
      tokyo: [0.2, 100, 22, 1.2],
      "san-francisco": [0.25, 140, 19, 1.4],
      toronto: [0.1, 90, 14, 1.0],
      "sao-paulo": [0.14, 60, 25, 1.2],
      london: [0.28, 130, 15, 1.2],
      paris: [0.14, 110, 17, 1.0],
      dubai: [0.08, 90, 35, 1.0],
      nairobi: [0.15, 35, 23, 1.0],
      sydney: [0.2, 100, 22, 1.0],
    } as const;
    for (const [id, [tariff, rent, ambient, market]] of Object.entries(expected)) {
      const city = getCity(id);
      expect([city.tariff, city.rent, city.ambientC, city.market]).toEqual([
        tariff,
        rent,
        ambient,
        market,
      ]);
    }
  });

  it("derives userCap from score and city market", () => {
    expect(getUserCap(20, 1.2)).toBeCloseTo(4800, 10);
    expect(getUserCap(37.1, 1.4)).toBeCloseTo(37.1 * 37.1 * 10 * 1.4, 8);
    expect(getUserCap(-5, 1.2)).toBe(0);
  });
});

describe("blocking modal and tutorial basics", () => {
  it("reports no blocking modal for a fresh game", () => {
    expect(getBlockingModal(makeGame())).toBeNull();
  });

  it("exposes getLiveModel only for the live model", () => {
    const s = fork(makeGame());
    s.models = [];
    expect(getLiveModel(s)).toBeUndefined();
  });
});
