import { describe, expect, it } from "vitest";
import { getCity } from "../../data/cities";
import { getGpuTier } from "../../data/gpus";
import { PPA, WORLD, type WorldEventTypeId } from "../../data/m4";
import {
  buyGpu,
  canBuyGpuTier,
  getEffectiveTariff,
  getGpuPrice,
  getMetrics,
  getPowerBill,
  getRegionAmbientBonus,
  getStockUpPrice,
  getWorldEffectDays,
  installGpu,
  isDcOffline,
  isGpuExportBlocked,
  isHqOffline,
  isPpaActive,
  isPpaAvailable,
  processWorldEvent,
  respondWorldEvent,
  startPpa,
  tick,
  tickWorldDay,
  updateStage,
  type GameState,
  type PendingWorldEvent,
} from "../index";
import { addModel, fork, makeModelRecord } from "./testUtils";
import { quietLab, withLiveModel } from "./m4Utils";

function event(
  type: WorldEventTypeId,
  extra: Partial<PendingWorldEvent> = {},
): PendingWorldEvent {
  return { id: "we-test", type, ...extra };
}

function withWebLive(s: GameState): GameState {
  return addModel(
    s,
    makeModelRecord(s, "nano", "live", {
      score: 50,
      userCap: 100_000,
    }),
  );
}

describe("world event triggers", () => {
  it("queues a repeating world_event from day 18 and can roll all five types", () => {
    const fresh = fork(quietLab(1));
    expect(fresh.events.some((e) => e.type === "world_event")).toBe(false);

    const seen = new Set<WorldEventTypeId>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const s = withWebLive(quietLab(seed));
      s.stage = "frontier"; // every event type is eligible here
      s.day = WORLD.firstDay;
      processWorldEvent(s);
      expect(s.world.pendingEvent).not.toBeNull();
      expect(s.stats.worldEvents).toBe(1);
      seen.add(s.world.pendingEvent!.type);
      const next = s.events.filter((e) => e.type === "world_event");
      expect(next).toHaveLength(1);
      expect(next[0].day).toBeGreaterThanOrEqual(
        s.day + WORLD.minIntervalDays,
      );
      expect(next[0].day).toBeLessThanOrEqual(s.day + WORLD.maxIntervalDays);
    }
    expect(seen).toEqual(
      new Set([
        "chipShortage",
        "exportControls",
        "heatWave",
        "dataLawsuit",
        "gridOutage",
      ]),
    );
  });

  it("never fires a data lawsuit without a live web-trained model", () => {
    for (let seed = 1; seed <= 120; seed += 1) {
      const s = quietLab(seed); // no live model at all
      s.day = WORLD.firstDay;
      processWorldEvent(s);
      expect(s.world.pendingEvent?.type).not.toBe("dataLawsuit");
    }
  });
});

describe("chip shortage", () => {
  it("marks GPU prices up 50%, lets the player stock up a T2, then expires", () => {
    const t2Price = getGpuTier("t2").price;
    const markedUp = Math.round(t2Price * WORLD.chipShortage.priceMult);
    const s = quietLab();
    s.world.chipShortageDays = 40;
    expect(getGpuPrice(s, "t2")).toBe(markedUp);
    expect(getStockUpPrice(s)).toBe(markedUp);
    expect(getWorldEffectDays(s).chipShortage).toBe(40);

    s.world.pendingEvent = event("chipShortage", {
      days: 40,
      priceMult: WORLD.chipShortage.priceMult,
    });
    const before = s.cash;
    const stocked = respondWorldEvent(s, "stockUp");
    expect(stocked.cash).toBeCloseTo(before - markedUp, 2);
    expect(stocked.rack.inventory).toContain("t2");
    expect(stocked.world.pendingEvent).toBeNull();

    // Riding it out costs nothing.
    const rode = respondWorldEvent(s, "rideOut");
    expect(rode.cash).toBe(s.cash);
    expect(rode.rack.inventory).toHaveLength(s.rack.inventory.length);

    // Counting down to zero clears the markup.
    for (let i = 0; i < 40; i += 1) tickWorldDay(s);
    expect(s.world.chipShortageDays).toBe(0);
    expect(getGpuPrice(s, "t2")).toBe(t2Price);
    expect(s.notices.some((n) => n.key === "world.chipOver")).toBe(true);
  });

  it("blocks the stock-up when the player cannot afford the marked-up T2", () => {
    const price = Math.round(getGpuTier("t2").price * WORLD.chipShortage.priceMult);
    const s = quietLab();
    s.cash = price - 1;
    s.world.chipShortageDays = 10;
    s.world.pendingEvent = event("chipShortage", {
      days: 10,
      priceMult: WORLD.chipShortage.priceMult,
    });
    const out = respondWorldEvent(s, "stockUp");
    expect(out.rack.inventory).not.toContain("t2");
    expect(out.cash).toBeCloseTo(price - 1, 2);
  });
});

describe("export controls", () => {
  it("blocks T4 and T5 in the home region for 60 days but not T3", () => {
    const s = quietLab(); // Jakarta → Asia
    expect(canBuyGpuTier(s, "t4")).toBe(true);

    s.world.exportControlsDays = WORLD.exportControls.days;
    s.world.exportRegions = ["asia", "europe"];
    expect(isGpuExportBlocked(s, "t4")).toBe(true);
    expect(isGpuExportBlocked(s, "t5")).toBe(true);
    expect(isGpuExportBlocked(s, "t3")).toBe(false);
    expect(canBuyGpuTier(s, "t4")).toBe(false);
    expect(canBuyGpuTier(s, "t3")).toBe(true);
    const before = s.cash;
    expect(buyGpu(s, "t4")).toBe(s);
    expect(s.cash).toBe(before);

    // A non-home region is unaffected.
    const elsewhere = fork(s);
    elsewhere.world.exportRegions = ["europe", "south-america"];
    expect(isGpuExportBlocked(elsewhere, "t4")).toBe(false);
    expect(canBuyGpuTier(elsewhere, "t4")).toBe(true);

    // Riding it out clears the controls when the days run out.
    s.world.pendingEvent = event("exportControls", {
      days: WORLD.exportControls.days,
      regions: ["asia", "europe"],
    });
    const acked = respondWorldEvent(s, "rideOut");
    expect(acked.world.pendingEvent).toBeNull();
    for (let i = 0; i < WORLD.exportControls.days; i += 1) tickWorldDay(acked);
    expect(acked.world.exportControlsDays).toBe(0);
    expect(acked.world.exportRegions).toEqual([]);
    expect(canBuyGpuTier(acked, "t4")).toBe(true);
  });
});

describe("heat wave", () => {
  it("adds +10°C ambient for 7–14 days, raises rack temperature, and expires", () => {
    let s = quietLab();
    s = withLiveModel(s);
    s = buyGpu(s, "t1");
    s = installGpu(s);
    const baseTemp = getMetrics(s).temperatureC;
    const baseBill = getPowerBill(s).current;

    s.world.heatWaves = [
      { id: "wave-1", regions: ["asia"], daysLeft: 10, bonusC: WORLD.heatWave.bonusC },
    ];
    expect(getRegionAmbientBonus(s, "asia")).toBe(10);
    expect(getRegionAmbientBonus(s, "europe")).toBe(0);
    expect(getMetrics(s).temperatureC).toBeCloseTo(baseTemp + 10, 10);
    expect(getPowerBill(s).current).toBeCloseTo(baseBill, 10);
    expect(getWorldEffectDays(s).heatWave).toBe(10);

    s.world.pendingEvent = event("heatWave", {
      days: 10,
      regions: ["asia"],
      bonusC: 10,
    });
    const throttled = respondWorldEvent(s, "throttle");
    expect(throttled.world.pendingEvent).toBeNull();
    expect(
      throttled.rack.gpus.filter((gpu) => gpu.enabled).length,
    ).toBeLessThan(s.rack.gpus.filter((gpu) => gpu.enabled).length);
    const rode = respondWorldEvent(s, "rideOut");
    expect(rode.rack.gpus.filter((gpu) => gpu.enabled).length).toBe(
      s.rack.gpus.filter((gpu) => gpu.enabled).length,
    );

    for (let i = 0; i < 10; i += 1) tickWorldDay(s);
    expect(s.world.heatWaves).toHaveLength(0);
    expect(getMetrics(s).temperatureC).toBeCloseTo(baseTemp, 10);
  });
});

describe("data lawsuit", () => {
  it("costs trust up front; settling pays the $10k–$50k fine, fighting is 50/50", () => {
    let s = quietLab();
    s = withWebLive(s);
    const fine = 24_000;
    s.trust = 80;
    // Applying the event already took 15 trust.
    s.world.pendingEvent = event("dataLawsuit", { fine });
    const settled = respondWorldEvent(s, "settle");
    expect(settled.cash).toBeCloseTo(s.cash - fine, 2);
    expect(settled.world.pendingEvent).toBeNull();

    let wins = 0;
    let losses = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const a = quietLab(seed);
      withLiveModel(a);
      a.trust = 80;
      a.world.pendingEvent = event("dataLawsuit", { fine });
      const out = respondWorldEvent(a, "fight");
      if (out.trust === 85) {
        wins += 1;
        expect(out.cash).toBeCloseTo(a.cash, 2);
        expect(out.notices.some((n) => n.key === "world.lawsuitWon")).toBe(true);
      } else {
        losses += 1;
        expect(out.trust).toBe(80);
        expect(out.cash).toBeCloseTo(a.cash - fine, 2);
        expect(out.notices.some((n) => n.key === "world.lawsuitLost")).toBe(true);
      }
    }
    expect(wins).toBeGreaterThan(10);
    expect(losses).toBeGreaterThan(10);
  });

  it("applies the fine bounds and −15 trust when the event fires", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const s = withWebLive(quietLab(seed));
      s.trust = 70;
      s.stage = "frontier";
      s.day = WORLD.firstDay;
      // Force the event through the public processor on a state whose only
      // eligible type is the lawsuit.
      s.world.chipShortageDays = 100;
      s.world.exportControlsDays = 100;
      s.world.heatWaves = Array.from({ length: WORLD.maxHeatWaves }, (_, i) => ({
        id: `w-${i}`,
        regions: ["asia"] as ["asia"],
        daysLeft: 5,
        bonusC: 10,
      }));
      processWorldEvent(s);
      const pending: PendingWorldEvent | null = s.world.pendingEvent;
      if (pending?.type === "dataLawsuit") {
        expect(s.trust).toBe(55);
        expect(pending.fine).toBeGreaterThanOrEqual(10_000);
        expect(pending.fine).toBeLessThanOrEqual(50_000);
        expect((pending.fine ?? 0) % 1_000).toBe(0);
        return;
      }
    }
    throw new Error("Lawsuit never fired");
  });
});

describe("grid outage", () => {
  it("offlines the chosen rack for 1–3 days; Free halt or API churn is the price", () => {
    let s = quietLab();
    s = withLiveModel(s);
    s.plans.apiCustomers = 500;
    s.world.pendingEvent = event("gridOutage", { days: 2, dcId: "hq" });

    const freeChoice = respondWorldEvent(s, "sacrificeFree");
    expect(isHqOffline(freeChoice)).toBe(true);
    expect(getWorldEffectDays(freeChoice).outage).toBe(2);
    expect(freeChoice.world.freeGrowthHaltDays).toBe(2);
    expect(freeChoice.plans.apiCustomers).toBe(500);
    expect(getMetrics(freeChoice).effectiveCompute).toBe(0);

    const apiChoice = respondWorldEvent(s, "sacrificeApi");
    expect(apiChoice.plans.apiCustomers).toBeCloseTo(500 * (1 - 0.2), 8);
    expect(apiChoice.world.freeGrowthHaltDays).toBe(0);
    expect(isDcOffline(apiChoice, "hq")).toBe(true);

    for (let i = 0; i < 2; i += 1) tickWorldDay(apiChoice);
    expect(isHqOffline(apiChoice)).toBe(false);
    expect(isDcOffline(apiChoice, "hq")).toBe(false);
  });
});

describe("nuclear PPA and T5", () => {
  it("unlocks at Frontier, costs $2M, completes after 90 days, and cuts the tariff ×0.3", () => {
    let s = quietLab();
    s = withLiveModel(s);
    s = buyGpu(s, "t2");
    s = installGpu(s, s.rack.inventory.indexOf("t2"));
    s.day = 5;
    expect(isPpaAvailable(s)).toBe(false);
    expect(startPpa(s)).toBe(s);

    s.stage = "frontier";
    expect(isPpaAvailable(s)).toBe(true);

    // The bill before and after: enabled kW × 24 h × the city tariff.
    const kw = s.rack.gpus
      .filter((gpu) => gpu.enabled)
      .reduce((sum, gpu) => sum + getGpuTier(gpu.tier).kw, 0);
    const expected = kw * 24 * getCity(s.company.cityId).tariff;
    expect(expected).toBeGreaterThan(0);
    const bill = getPowerBill(s);
    expect(bill.current).toBeCloseTo(expected, 6);
    expect(bill.withPpa).toBeCloseTo(expected * PPA.tariffFactor, 6);

    // Not enough cash: no start.
    const poor = fork(s);
    poor.cash = PPA.cost - 1;
    expect(startPpa(poor)).toBe(poor);

    const started = startPpa(s);
    expect(started.cash).toBeCloseTo(s.cash - PPA.cost, 2);
    expect(started.ppaStatus).toBe("building");
    expect(started.ppaReadyDay).toBe(s.day + PPA.buildDays);
    const done = started.events.find((e) => e.type === "ppa_complete");
    expect(done?.day).toBe(started.ppaReadyDay);

    // Complete via the queued event one day later (kept short for the test).
    const ready = fork(started);
    ready.events = [
      { id: ready.nextEventId, day: ready.day + 1, type: "ppa_complete" },
    ];
    ready.nextEventId += 1;
    ready.ppaReadyDay = ready.day + 1;
    const active = tick(ready);
    expect(active.ppaStatus).toBe("active");
    expect(isPpaActive(active)).toBe(true);
    expect(getEffectiveTariff(active, "jakarta")).toBeCloseTo(
      getCity("jakarta").tariff * PPA.tariffFactor,
      10,
    );
    expect(getEffectiveTariff(active, "san-francisco")).toBeCloseTo(
      getCity("san-francisco").tariff * PPA.tariffFactor,
      10,
    );
    // Once active, the real power bill equals the "with PPA" estimate.
    const activeBill = kw * 24 * getEffectiveTariff(active, active.company.cityId);
    expect(activeBill).toBeCloseTo(bill.withPpa, 6);
    expect(getPowerBill(active).current).toBeGreaterThan(activeBill);

  });

  it("gates T5 behind an active PPA and lets it be bought once active", () => {
    const s = quietLab();
    s.cash = 200_000;
    expect(canBuyGpuTier(s, "t5")).toBe(false);
    expect(buyGpu(s, "t5")).toBe(s);

    s.ppaStatus = "building";
    expect(canBuyGpuTier(s, "t5")).toBe(false);

    s.ppaStatus = "active";
    // M5: active PPA is required but not enough; Custom Silicon research also unlocks T5.
    expect(canBuyGpuTier(s, "t5")).toBe(false);
    s.research.unlocked.push("customSilicon");
    expect(canBuyGpuTier(s, "t5")).toBe(true);
    const bought = buyGpu(s, "t5");
    expect(bought.rack.inventory).toContain("t5");
    expect(bought.cash).toBeCloseTo(s.cash - 80_000, 2);
  });

  it("does not offer the PPA again once built or active", () => {
    const s = quietLab();
    s.stage = "frontier";
    expect(isPpaAvailable(s)).toBe(true);
    s.ppaStatus = "building";
    expect(isPpaAvailable(s)).toBe(false);
    s.ppaStatus = "active";
    expect(isPpaAvailable(s)).toBe(false);
  });
});

describe("stage updates", () => {
  it("turns stage-ups into news and keeps the highest stage reached", () => {
    const s = quietLab();
    s.users = 500;
    updateStage(s);
    expect(s.stage).toBe("garage");
    s.users = 5_000;
    updateStage(s);
    expect(s.stage).toBe("startup");
    s.users = 100;
    updateStage(s);
    expect(s.stage).toBe("startup");
    expect(s.news.some((n) => n.type === "stage")).toBe(true);
  });
});
