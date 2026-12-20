import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import {
  addHype,
  announceModel,
  cancelAnnouncement,
  clampHype,
  getDisappointmentChurn,
  getGrowthMultiplier,
  getReleaseHypeBonus,
  getScoreBasePart,
  isHypeBubble,
  releaseModel,
  runDemoDay,
  runTeaser,
  setPlanPrice,
  tick,
  triggerDisappointment,
  type GameState,
} from "../index";
import {
  addModel,
  fork,
  makeGame,
  makeModelRecord,
  withBasicTutorialDone,
} from "./testUtils";

/** A quiet company with cash, hype 0, the web dataset, and no live model. */
function hypeState(): GameState {
  const s = withBasicTutorialDone(makeGame(21));
  s.cash = 100_000;
  s.ownedDatasets = ["web"];
  s.hype = 0;
  // One T1 gives enough inference capacity for ~1,000 Free users.
  s.rack.gpus.push({ id: "gpu-hype", tier: "t1", enabled: true, slot: 0 });
  return s;
}

function withLiveNano(state: GameState, score = 45): GameState {
  return addModel(
    state,
    makeModelRecord(state, "nano", "live", { score, userCap: 50_000 }),
  );
}

describe("hype growth multiplier and decay", () => {
  it("grows 0.5x at 0 hype, 1.0x at 50, and 1.25x extra above 80", () => {
    const s = hypeState();
    expect(getGrowthMultiplier(s)).toBe(0.5);
    s.hype = 50;
    expect(getGrowthMultiplier(s)).toBeCloseTo(1, 12);
    s.hype = 80;
    expect(getGrowthMultiplier(s)).toBeCloseTo(1.3, 12);
    expect(isHypeBubble(s)).toBe(false);
    s.hype = 81;
    expect(isHypeBubble(s)).toBe(true);
    expect(getGrowthMultiplier(s)).toBeCloseTo(1.31 * 1.25, 12);
    s.hype = 100;
    expect(getGrowthMultiplier(s)).toBeCloseTo(1.5 * 1.25, 12);
  });

  it("clamps hype to 0-100 and decays 3 per day in tick", () => {
    const s = hypeState();
    addHype(s, 150);
    expect(s.hype).toBe(100);
    addHype(s, -500);
    expect(s.hype).toBe(0);
    expect(clampHype(-10)).toBe(0);
    expect(clampHype(250)).toBe(100);
    expect(clampHype(42)).toBe(42);

    const day0 = withLiveNano(hypeState());
    day0.hype = 50;
    const day1 = tick(day0);
    expect(day1.hype).toBe(47);
    const day2 = tick(day1);
    expect(day2.hype).toBe(44);
    // Low hype stops at 0.
    const low = withLiveNano(hypeState());
    low.hype = 2;
    expect(tick(low).hype).toBe(0);
  });

  it("applies the hype multiplier to Free growth in tick", () => {
    const make = (hype: number) => {
      const s = withLiveNano(hypeState());
      s.users = 100;
      s.hype = hype;
      return s;
    };
    const cold = make(0);
    const warm = make(50);
    const nextCold = tick(cold);
    const nextWarm = tick(warm);
    const gainCold = nextCold.users - cold.users;
    const gainWarm = nextWarm.users - warm.users;
    expect(gainWarm / gainCold).toBeCloseTo(2, 6);
  });
});

describe("hype sources", () => {
  it("scales release hype from 10 to 30 by score vs the pre-run projection", () => {
    expect(getReleaseHypeBonus(40, 40)).toBe(15);
    expect(getReleaseHypeBonus(42, 40)).toBe(21);
    expect(getReleaseHypeBonus(45, 40)).toBe(30);
    expect(getReleaseHypeBonus(80, 40)).toBe(30);
    expect(getReleaseHypeBonus(39, 40)).toBe(12);
    expect(getReleaseHypeBonus(10, 40)).toBe(10);
  });

  it("runs a teaser for $500 (+15 hype), and refuses when cash is short", () => {
    const s = hypeState();
    const after = runTeaser(s);
    expect(after.cash).toBe(s.cash - 500);
    expect(after.hype).toBe(15);
    expect(after.notices.at(-1)?.key).toBe("hype.teaser");

    const broke = fork(s);
    broke.cash = 499;
    expect(runTeaser(broke)).toBe(broke);
    // Teaser hype clamps at 100.
    const loud = fork(s);
    loud.hype = 95;
    expect(runTeaser(loud).hype).toBe(100);
  });

  it("runs a demo day for $2,000 (+20 hype) only with a live model", () => {
    const s = hypeState();
    expect(runDemoDay(s)).toBe(s);
    const live = withLiveNano(s);
    const after = runDemoDay(live);
    expect(after.cash).toBe(s.cash - 2_000);
    expect(after.hype).toBe(20);
    expect(after.notices.at(-1)?.key).toBe("hype.demoDay");

    const broke = fork(live);
    broke.cash = 1_999;
    expect(runDemoDay(broke)).toBe(broke);
  });

  it("announces a model for 7/14/30 days (+15 hype), one at a time", () => {
    const s = hypeState();
    s.day = 3;
    expect(announceModel(s, "nano", "web", 10)).toBe(s);
    expect(announceModel(s, "nano", "curated", 7)).toBe(s);
    expect(s.announcement).toBeNull();

    const announced = announceModel(s, "nano", "web", 30);
    expect(announced.hype).toBe(15);
    expect(announced.announcement).toEqual({
      modelId: "nano",
      datasetId: "web",
      promisedDay: 33,
      startDay: 3,
    });
    expect(
      announced.events.some(
        (event) => event.type === "announcement_deadline" && event.day === 34,
      ),
    ).toBe(true);
    // Only one announcement at a time.
    expect(announceModel(announced, "nano", "web", 14)).toBe(announced);
  });

  it("rewards an on-time release with +25 hype and clears the announcement", () => {
    const s = announceModel(hypeState(), "nano", "web", 14);
    const base = getScoreBasePart("nano", "web");
    const withModel = addModel(
      s,
      makeModelRecord(s, "nano", "trained", { score: Math.round(base) }),
    );
    const released = releaseModel(withModel, withModel.models[0].id);
    expect(released.announcement).toBeNull();
    expect(released.stats.disappointments).toBe(0);
    expect(released.hype).toBe(
      15 + getReleaseHypeBonus(Math.round(base), base) + 25,
    );
    expect(released.notices.some((notice) => notice.key === "hype.onTime")).toBe(
      true,
    );
    // Releasing after the promised day is handled by the deadline event, not here.
    const s2 = announceModel(hypeState(), "nano", "web", 14);
    s2.day = 20;
    const late = addModel(
      s2,
      makeModelRecord(s2, "nano", "trained", { score: Math.round(base) }),
    );
    expect(releaseModel(late, late.models[0].id).stats.disappointments).toBe(0);
  });

  it("triggers disappointment when the promised day passes: hype 0, +20% churn, trust -15", () => {
    const s = withLiveNano(hypeState());
    s.day = 10;
    s.hype = 30;
    s.users = 1_000;
    s.announcement = {
      modelId: "nano",
      datasetId: "web",
      promisedDay: 10,
      startDay: 3,
    };
    s.events.push({ id: 999, day: 11, type: "announcement_deadline" });
    const trustBefore = s.trust;

    const d1 = tick(s);
    expect(d1.day).toBe(11);
    expect(d1.announcement).toBeNull();
    expect(d1.hype).toBe(0);
    expect(d1.disappointment).toEqual({
      daysLeft: BALANCE.hype.disappointmentDays,
      churn: BALANCE.hype.churnPenalty,
    });
    expect(d1.trust).toBe(trustBefore - BALANCE.hype.trustPenalty);
    expect(d1.stats.disappointments).toBe(1);
    expect(d1.notices.some((notice) => notice.key === "hype.disappointment")).toBe(true);
    expect(d1.notices.some((notice) => notice.key === "board.disappointment")).toBe(true);
    expect(getDisappointmentChurn(d1)).toBe(0.2);

    // Day 2 of disappointment: all growth/churn is cut by 20%.
    const withChurn = tick(d1);
    const base = fork(d1);
    base.disappointment = { daysLeft: 0, churn: 0 };
    const withoutChurn = tick(base);
    // Trust is 35 after the -15 hit, so the churn multiplier is 1.15.
    const trustMult = 0.5 + (100 - d1.trust) / 100;
    expect(trustMult).toBeCloseTo(1.15, 12);
    expect(withChurn.users).toBeCloseTo(
      withoutChurn.users * (1 - 0.2 * trustMult),
      6,
    );
    expect(withChurn.users).toBeLessThan(withoutChurn.users);
    expect(getDisappointmentChurn(withChurn)).toBe(0.2);

    // After 7 days the churn penalty ends.
    let s2 = d1;
    for (let i = 0; i < 7; i += 1) s2 = tick(s2);
    expect(s2.disappointment.daysLeft).toBe(0);
    expect(getDisappointmentChurn(s2)).toBe(0);
    expect(s2.users).toBeGreaterThan(0);
    // Recoverable: growth resumes once hype is rebuilt.
    const recovered = runTeaser(s2);
    expect(tick(recovered).users).toBeGreaterThan(0);
  });

  it("doubles the disappointment churn to 40% when hype was above 80", () => {
    const s = withLiveNano(hypeState());
    s.hype = 100;
    s.day = 4;
    s.announcement = {
      modelId: "nano",
      datasetId: "web",
      promisedDay: 4,
      startDay: 0,
    };
    s.events.push({ id: 999, day: 5, type: "announcement_deadline" });
    const late = tick(s);
    expect(late.hype).toBe(0);
    expect(late.disappointment.churn).toBe(BALANCE.hype.bubbleChurnPenalty);
    expect(late.disappointment.churn).toBe(0.4);
    expect(late.disappointment.daysLeft).toBe(7);
    expect(late.trust).toBe(50 - 15);
  });

  it("cancelling an announcement counts as a disappointment", () => {
    const s = announceModel(hypeState(), "nano", "web", 7);
    s.day = 2;
    const cancelled = cancelAnnouncement(s);
    expect(cancelled.announcement).toBeNull();
    expect(cancelled.hype).toBe(0);
    expect(cancelled.disappointment.churn).toBe(0.2);
    expect(cancelled.trust).toBe(35);
    expect(cancelAnnouncement(hypeState())).toEqual(hypeState());
  });

  it("adds +5 hype on a price drop with a 7-day cooldown", () => {
    const s = hypeState();
    s.day = 10;
    const dropped = setPlanPrice(s, "plus", 8);
    expect(dropped.hype).toBe(5);
    expect(dropped.plans.plusPrice).toBe(8);
    expect(dropped.plans.priceDropReadyDay).toBe(17);
    // Raising a price gives nothing.
    const raised = setPlanPrice(s, "plus", 12);
    expect(raised.hype).toBe(0);
    // Second drop inside the cooldown gives nothing.
    const again = setPlanPrice(
      { ...dropped, day: 16 },
      "plus",
      7,
    );
    expect(again.hype).toBe(5);
    expect(again.plans.priceDropReadyDay).toBe(17);
    // After the cooldown the next drop counts.
    const later = setPlanPrice(
      { ...dropped, day: 17 },
      "pro",
      50,
    );
    expect(later.hype).toBe(10);
    expect(later.plans.priceDropReadyDay).toBe(24);
  });

  it("grants +10 hype for a top-3 release, and ties put the player first", () => {
    const base = getScoreBasePart("small", "web");
    function releaseAt(score: number) {
      const s = hypeState();
      s.leaderboardUnlocked = true;
      s.hype = 50;
      const withModel = addModel(
        s,
        makeModelRecord(s, "small", "trained", { score }),
      );
      const released = releaseModel(withModel, withModel.models[0].id);
      return { released, bonus: getReleaseHypeBonus(score, base) };
    }
    // 47 beats DeepSeas (46): rank 3.
    const third = releaseAt(47);
    expect(third.released.hype).toBe(50 + third.bonus + 10);
    expect(
      third.released.notices.some((notice) => notice.key === "hype.topThree"),
    ).toBe(true);
    // 46 ties DeepSeas and is placed above it: still rank 3.
    const tied = releaseAt(46);
    expect(tied.released.hype).toBe(50 + tied.bonus + 10);
    // 30 sits below the whole board: no bonus.
    const low = releaseAt(30);
    expect(low.released.hype).toBe(50 + low.bonus);
    // A locked leaderboard never grants the bonus.
    const lockedState = addModel(
      hypeState(),
      makeModelRecord(hypeState(), "small", "trained", { score: 47 }),
    );
    const locked = releaseModel(lockedState, lockedState.models[0].id);
    expect(locked.hype).toBe(getReleaseHypeBonus(47, base));
  });

  it("a direct disappointment resets hype, trust, and churn once per call", () => {
    const s = hypeState();
    s.hype = 60;
    triggerDisappointment(s);
    expect(s.hype).toBe(0);
    expect(s.disappointment).toEqual({ daysLeft: 7, churn: 0.2 });
    expect(s.trust).toBe(35);
    expect(s.stats.disappointments).toBe(1);
  });
});
