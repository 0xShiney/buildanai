import { describe, expect, it } from "vitest";
import { FUNDING } from "../../data/m4";
import {
  acceptOffer,
  acquireDataset,
  buyGpu,
  declineOffer,
  disableTutorial,
  dismissEnding,
  dismissGoalSummary,
  getBlockingModal,
  getDeclinedOffers,
  getFreeGrowthFactor,
  getGrowthMultiplier,
  getMetrics,
  getOfferDaysLeft,
  getPendingFundingOffer,
  getUnlockedPanels,
  getUserCap,
  installGpu,
  markModelRevealed,
  releaseModel,
  resolveCoup,
  resolveDecision,
  respondIncident,
  setBreaker,
  skipTutorialStep,
  startTraining,
  tick,
  toggleGpu,
  upgradeCooling,
  upgradePower,
  type GameState,
} from "../index";
import {
  addModel,
  fork,
  makeGame,
  makeModelRecord,
  pumpInbox,
  withBasicTutorialDone,
} from "./testUtils";

/** Jakarta, 4× T2 installed, 4.0 kW power, CRAC. Raw compute 14. */
function strongLab(seed = 7): GameState {
  let s = makeGame(seed);
  s.cash = 100_000;
  s = withBasicTutorialDone(s);
  s = upgradePower(s);
  s = upgradeCooling(s);
  for (let i = 0; i < 4; i += 1) s = buyGpu(s, "t2");
  for (let i = 0; i < 4; i += 1) {
    s = installGpu(s, s.rack.inventory.indexOf("t2"));
  }
  return s;
}

/** Cross 300 users, tick, and accept the preseed offer. */
function acceptSeedOffer(state: GameState): GameState {
  let s = fork(state);
  s.users = 295;
  s = tick(s);
  const offer = getPendingFundingOffer(s);
  expect(offer?.roundId).toBe("preseed");
  return acceptOffer(s, offer!.id);
}

/** Answer non-reveal dialogs that would freeze the tick during a long run. */
function clearBlocking(state: GameState): GameState {
  let s = state;
  for (let guard = 0; guard < 60; guard += 1) {
    // M5: actionable inbox items never block. Decline offers here, as before.
    s = pumpInbox(s, {
      funding: "decline",
      prospect: "decline",
      poach: "release",
      worldEvent: (_state, event) =>
        event.type === "dataLawsuit"
          ? "fight"
          : event.type === "gridOutage"
            ? "sacrificeFree"
            : "rideOut",
      acquisition: "decline",
      opportunity: "decline",
      research: null,
      skipNewTips: true,
    });
    const modal = getBlockingModal(s);
    if (!modal || modal === "reveal") return s;
    if (modal === "goal") {
      s = dismissGoalSummary(s);
    } else if (modal === "coup") {
      s = resolveCoup(s, "stepAside");
    } else if (modal === "ending") {
      s = dismissEnding(s);
    } else if (modal === "incident") {
      s = respondIncident(s, "deny");
    } else if (modal === "decision") {
      const kind = s.activeRun!.pendingDecision!.kind;
      s = resolveDecision(s, kind === "lossSpike" ? "rollback" : "clean");
    } else {
      return s;
    }
  }
  return s;
}

function driveToCompletion(state: GameState): GameState {
  let s = state;
  for (let i = 0; i < 2_000; i += 1) {
    s = clearBlocking(s);
    if (!s.activeRun) return s;
    if (s.activeRun.pendingDecision) {
      const kind = s.activeRun.pendingDecision.kind;
      s = resolveDecision(s, kind === "lossSpike" ? "rollback" : "clean");
      continue;
    }
    s = tick(s);
  }
  throw new Error("Training did not finish");
}

describe("release, migration, and user growth", () => {
  it("releasing the first model starts free growth with no migration dip", () => {
    let s = strongLab();
    const nano = makeModelRecord(s, "nano", "trained", { score: 20, revealed: true });
    s = addModel(s, nano);
    s = releaseModel(s, nano.id);
    expect(s.models[0].status).toBe("live");
    expect(s.migrationDipDays).toBe(0);
    expect(s.users).toBe(0);

    const next = tick(s);
    expect(next.users).toBeCloseTo(
      5 * getGrowthMultiplier(s) * getFreeGrowthFactor(s),
      8,
    );
    expect(next.migrationDipDays).toBe(0);
  });

  it("releasing a new model keeps users, retires the old model, applies the new cap, and dips growth 10% for 2 days", () => {
    const s = strongLab();
    const nano = makeModelRecord(s, "nano", "live", { score: 20 });
    const small = makeModelRecord(s, "small", "trained", { score: 37 });
    s.models = [nano, small];
    s.users = 400;

    const released = releaseModel(s, small.id);
    expect(released.models.find((m) => m.id === nano.id)!.status).toBe("retired");
    expect(released.models.find((m) => m.id === small.id)!.status).toBe("live");
    expect(released.users).toBe(400);
    expect(released.migrationDipDays).toBe(2);
    expect(released.notices.at(-1)?.key).toBe("release.migrate");

    const cap = small.userCap;
    expect(cap).toBe(Math.round(getUserCap(37, 1.2)));

    // Day 1: growth × 0.9 × the hype multiplier.
    const d1 = tick(released);
    const g1 =
      Math.max(5, 400 * 0.08) *
      (1 - 400 / cap) *
      0.9 *
      getGrowthMultiplier(released);
    expect(d1.users).toBeCloseTo(400 + g1, 8);
    expect(d1.migrationDipDays).toBe(1);

    // Day 2: growth × 0.9 again, with one day of hype decay.
    const d2 = tick(d1);
    const g2 =
      Math.max(5, d1.users * 0.08) *
      (1 - d1.users / cap) *
      0.9 *
      getGrowthMultiplier(d1);
    expect(d2.users).toBeCloseTo(d1.users + g2, 8);
    expect(d2.migrationDipDays).toBe(0);

    // Day 3: normal growth, capped by the new model's userCap.
    const d3 = tick(d2);
    const g3 =
      Math.max(5, d2.users * 0.08) *
      (1 - d2.users / cap) *
      getGrowthMultiplier(d2);
    expect(d3.users).toBeCloseTo(d2.users + g3, 8);
    expect(d3.users).toBeLessThanOrEqual(cap);
  });

  it("losing the user battle: demand over inference capacity churns 3% per day and latency rises", () => {
    let s = installGpu(makeGame(4));
    s = withBasicTutorialDone(s);
    const small = makeModelRecord(s, "small", "live", {
      score: 40,
      userCap: 30_000,
    });
    s = addModel(s, small);
    s.users = 1_000;

    // 1 T1 → inference compute 1. Demand = 1000 × 3 / 2000 = 1.5 → overload.
    const before = getMetrics(s);
    expect(before.inferenceCompute).toBeCloseTo(1, 10);
    expect(before.demand).toBeCloseTo(1.5, 10);
    expect(before.overloaded).toBe(true);

    const d1 = tick(s);
    expect(d1.users).toBeCloseTo(1000 * 0.97, 8);
    expect(d1.overloadStreak).toBe(1);
    expect(d1.stats.daysOverloaded).toBe(1);
    expect(getMetrics(d1).latencyMs).toBe(420 + 140);
    expect(d1.tutorial.active).toBe("overload");

    const d2 = tick(d1);
    expect(d2.users).toBeCloseTo(1000 * 0.97 * 0.97, 8);
    expect(d2.overloadStreak).toBe(2);
    expect(getMetrics(d2).latencyMs).toBe(420 + 2 * 140);

    // Add two T2 cards: raw compute 8, enough for demand 1.41.
    let saved = d2;
    saved = buyGpu(saved, "t2");
    saved = buyGpu(saved, "t2");
    saved = installGpu(saved);
    saved = installGpu(saved);
    expect(getMetrics(saved).overloaded).toBe(false);

    const recovered = tick(saved);
    const cap = small.userCap;
    const expectedGain =
      Math.max(5, d2.users * 0.08) *
      (1 - d2.users / cap) *
      getGrowthMultiplier(saved);
    expect(recovered.overloadStreak).toBe(0);
    expect(recovered.users).toBeCloseTo(d2.users + expectedGain, 8);
    expect(getMetrics(recovered).latencyMs).toBeLessThan(420);
    expect(recovered.tutorial.completed).toContain("overload");
    expect(recovered.tutorial.active).toBeNull();
  });

  it("treats zero inference compute with waiting users as overloaded", () => {
    let s = installGpu(makeGame(4));
    s = withBasicTutorialDone(s);
    s = addModel(s, makeModelRecord(s, "nano", "live", { score: 25 }));
    s.users = 100;
    s = toggleGpu(s, s.rack.gpus[0].id);

    const metrics = getMetrics(s);
    expect(metrics.inferenceCompute).toBe(0);
    expect(metrics.overloaded).toBe(true);
    expect(metrics.utilization).toBe(Number.POSITIVE_INFINITY);

    const day = tick(s);
    expect(day.users).toBeCloseTo(97, 8);
    expect(getMetrics(day).latencyMs).toBe(420 + 140);
  });

  it("only one model is live at a time", () => {
    let s = strongLab();
    const a = makeModelRecord(s, "nano", "live", { score: 20 });
    const b = makeModelRecord(s, "nano", "trained", { score: 22 });
    const c = makeModelRecord(s, "small", "trained", { score: 37 });
    s = addModel(addModel(addModel(s, a), b), c);
    s = releaseModel(s, b.id);
    expect(s.models.filter((m) => m.status === "live")).toHaveLength(1);
    s = releaseModel(s, c.id);
    expect(s.models.filter((m) => m.status === "live")).toHaveLength(1);
    const live = s.models.find((m) => m.status === "live")!;
    expect(live.id).toBe(c.id);
    expect(releaseModel(s, c.id)).toBe(s);
  });
});

describe("funding offers", () => {
  it("offers preseed $50k at 300 users and seed $250k at 8,000 users; accepting adds cash", () => {
    let s = strongLab();
    s = addModel(
      s,
      makeModelRecord(s, "nano", "live", { score: 30, userCap: 100_000 }),
    );
    s.users = 295;

    const d1 = tick(s); // crosses 300 → preseed offer pending
    expect(d1.users).toBeGreaterThanOrEqual(300);
    const preOffer = getPendingFundingOffer(d1);
    expect(preOffer).toMatchObject({
      roundId: "preseed",
      amount: 50_000,
      equity: 0.1,
      status: "pending",
    });
    expect(preOffer!.kpi.kind).toBe("users");
    expect(preOffer!.kpi.target).toBeGreaterThanOrEqual(1_000);
    // M5: funding offers are inbox items and do not pause the game.
    expect(getBlockingModal(d1)).toBeNull();
    expect(
      d1.inbox.some((thread) => thread.kind === "funding" && thread.status === "open"),
    ).toBe(true);

    const equityBefore = d1.equity;
    const accepted = acceptOffer(d1, preOffer!.id);
    expect(accepted.fundingOffers.find((o) => o.id === preOffer!.id)!.status).toBe("accepted");
    expect(accepted.cash).toBeCloseTo(d1.cash + 50_000, 2);
    expect(accepted.stats.fundingRaised).toBe(50_000);
    expect(accepted.equity).toBeCloseTo(equityBefore * 0.9, 4);
    expect(accepted.roundIndex).toBe(1);
    expect(getBlockingModal(accepted)).toBeNull();
    expect(acceptOffer(accepted, preOffer!.id)).toBe(accepted);

    const seedDay = { ...fork(accepted), users: 7_995 };
    const d2 = tick(seedDay); // crosses 8,000 → seed offer pending (goal summary comes first)
    expect(d2.users).toBeGreaterThanOrEqual(8_000);
    expect(getBlockingModal(d2)).toBe("goal");
    const cleared = dismissGoalSummary(d2);
    const seedOffer = getPendingFundingOffer(cleared);
    expect(seedOffer).toMatchObject({
      roundId: "seed",
      amount: 250_000,
      status: "pending",
    });
    expect(seedOffer!.kpi.kind).toBe("revenue");
    const seedAccepted = acceptOffer(cleared, seedOffer!.id);
    expect(seedAccepted.cash).toBeCloseTo(cleared.cash + 250_000, 2);
    expect(seedAccepted.stats.fundingRaised).toBe(300_000);
    expect(seedAccepted.roundIndex).toBe(2);
    expect(getBlockingModal(seedAccepted)).toBeNull();
  });

  it("a declined offer stays parked for 10 days, then expires and cannot be accepted", () => {
    let s = strongLab();
    s = addModel(
      s,
      makeModelRecord(s, "nano", "live", { score: 30, userCap: 100_000 }),
    );
    s = acceptSeedOffer(s);
    s = fork(s);
    s.users = 7_990;
    s = tick(s);
    const offer = getPendingFundingOffer(s)!;
    expect(offer.roundId).toBe("seed");

    const declined = dismissGoalSummary(declineOffer(s, offer.id));
    expect(declined.goal.summarySeen).toBe(true);
    const parked = declined.fundingOffers.find((o) => o.id === offer.id)!;
    expect(parked.status).toBe("declined");
    expect(parked.expiresAt).toBe(declined.day + FUNDING.offerExpiryDays);
    expect(getPendingFundingOffer(declined)).toBeUndefined();
    expect(getBlockingModal(declined)).toBeNull();
    expect(getDeclinedOffers(declined)).toHaveLength(1);
    expect(getOfferDaysLeft(declined, parked)).toBe(10);

    let current = declined;
    for (let i = 0; i < 9; i += 1) {
      current = tick(current);
      const parkedNow = current.fundingOffers.find((o) => o.id === offer.id)!;
      expect(parkedNow.status).toBe("declined");
      expect(getOfferDaysLeft(current, parkedNow)).toBe(9 - i);
    }

    const expiredDay = tick(current);
    const expired = expiredDay.fundingOffers.find((o) => o.id === offer.id)!;
    expect(expired.status).toBe("expired");
    expect(expiredDay.notices.some((n) => n.key === "funding.expired")).toBe(true);
    expect(getDeclinedOffers(expiredDay)).toHaveLength(0);
    expect(acceptOffer(expiredDay, offer.id)).toBe(expiredDay);
  });

  it("a parked offer can still be accepted before it expires", () => {
    let s = strongLab();
    s = addModel(
      s,
      makeModelRecord(s, "nano", "live", { score: 30, userCap: 100_000 }),
    );
    s = acceptSeedOffer(s);
    s = fork(s);
    s.users = 7_990;
    s = tick(s);
    const offer = getPendingFundingOffer(s)!;
    expect(offer.roundId).toBe("seed");
    let parked = dismissGoalSummary(declineOffer(s, offer.id));
    parked = tick(tick(parked));

    const before = parked.cash;
    const accepted = acceptOffer(parked, offer.id);
    expect(accepted.fundingOffers.find((o) => o.id === offer.id)!.status).toBe("accepted");
    expect(accepted.cash).toBeCloseTo(before + 250_000, 2);
    expect(accepted.stats.fundingRaised).toBe(300_000); // 50,000 preseed + 250,000 seed
  });
});

describe("goal and fail states", () => {
  it("8,000 users completes M1 once, shows a summary, and lets play continue", () => {
    let s = strongLab();
    s = addModel(
      s,
      makeModelRecord(s, "nano", "live", { score: 30, userCap: 100_000 }),
    );
    s = acceptSeedOffer(s);
    s = fork(s);
    s.users = 7_990;

    const reached = tick(s);
    expect(reached.users).toBeGreaterThanOrEqual(8_000);
    expect(reached.goal.reached).toBe(true);
    expect(reached.goal.summarySeen).toBe(false);
    expect(reached.goal.reachedDay).toBeLessThanOrEqual(reached.day);

    // Goal summary comes before the 8,000-user seed funding dialog.
    expect(getBlockingModal(reached)).toBe("goal");
    const seedOffer = reached.fundingOffers.find((o) => o.roundId === "seed")!;
    expect(seedOffer).toMatchObject({ status: "pending", amount: 250_000 });

    const dismissed = dismissGoalSummary(reached);
    expect(dismissed.goal.summarySeen).toBe(true);
    expect(getBlockingModal(dismissed)).toBeNull();
    expect(
      dismissed.inbox.some((thread) => thread.kind === "funding" && thread.status === "open"),
    ).toBe(true);

    const accepted = acceptOffer(dismissed, seedOffer.id);
    expect(accepted.cash).toBeCloseTo(dismissed.cash + 250_000, 2);
    expect(getBlockingModal(accepted)).toBeNull();

    let later = accepted;
    for (let i = 0; i < 20; i += 1) {
      later = clearBlocking(tick(later));
    }
    expect(later.goal.reached).toBe(true);
    expect(later.goal.summarySeen).toBe(true);
    expect(later.goal.reachedDay).toBe(reached.goal.reachedDay);
    expect(later.events.some((e) => e.type === "goal_check")).toBe(false);
    expect(later.fundingOffers).toHaveLength(2);
    expect(later.gameOver).toBe(false);
    expect(dismissGoalSummary(later)).toBe(later);
  });

  it("gives one $10,000 bridge loan after 10 negative days; the second time is game over", () => {
    let s = installGpu(makeGame(5, "san-francisco")); // rent $140/day
    s = withBasicTutorialDone(s);
    s.cash = 0;

    for (let i = 0; i < 9; i += 1) {
      s = clearBlocking(tick(s));
      expect(s.bridgeUsed).toBe(false);
      expect(s.gameOver).toBe(false);
    }
    expect(s.negativeDays).toBe(9);

    s = clearBlocking(tick(s));
    expect(s.bridgeUsed).toBe(true);
    expect(s.gameOver).toBe(false);
    expect(s.negativeDays).toBe(0);
    // SF rent $140/day + T1 power 0.35 kW × 24 × $0.25 = $2.10/day.
    const sfDailyCost = 140 + 0.35 * 24 * 0.25;
    expect(s.cash).toBeCloseTo(10_000 - 10 * sfDailyCost, 2);
    expect(s.notices.at(-1)?.key).toBe("loan.bridge");

    const afterLoan = fork(s);
    afterLoan.cash = 0;
    let t = afterLoan;
    for (let i = 0; i < 9; i += 1) {
      t = clearBlocking(tick(t));
      expect(t.gameOver).toBe(false);
    }
    t = clearBlocking(tick(t));
    expect(t.gameOver).toBe(true);
    // M5: declining inbox offers also adds notices after the loan notice.
    expect(t.notices.some((notice) => notice.key === "loan.gameOver")).toBe(true);
    expect(tick(t)).toBe(t);
  });

  it("resets the negative-day streak when cash is back above zero", () => {
    let s = installGpu(makeGame(5, "san-francisco"));
    s = withBasicTutorialDone(s);
    s.cash = 0;
    for (let i = 0; i < 6; i += 1) {
      s = clearBlocking(tick(s));
    }
    expect(s.negativeDays).toBe(6);
    s = { ...fork(s), cash: 1_000 };
    s = clearBlocking(tick(s));
    expect(s.cash).toBeCloseTo(1_000 - (140 + 0.35 * 24 * 0.25), 2);
    expect(s.negativeDays).toBe(0);
    for (let i = 0; i < 2; i += 1) s = clearBlocking(tick(s));
    expect(s.cash).toBeGreaterThan(0);
    expect(s.bridgeUsed).toBe(false);
    expect(s.negativeDays).toBe(0);
  });
});

describe("contextual tutorial", () => {
  it("walks through skip, install, data, train, and release without a slideshow", () => {
    let s = makeGame(2);
    expect(s.tutorial.active).toBe("install");

    // Skip the first tip. It stays completed, and the next tip appears once eligible.
    s = skipTutorialStep(s);
    expect(s.tutorial.completed).toContain("install");
    expect(s.tutorial.active).toBeNull();
    expect(getUnlockedPanels(s)).toEqual(["hq", "inbox", "staff"]);

    s = installGpu(s);
    expect(s.tutorial.active).toBe("data");
    expect(getUnlockedPanels(s)).toEqual(["hq", "inbox", "data", "staff"]);

    s = acquireDataset(s, "web");
    expect(s.tutorial.active).toBe("train");
    expect(getUnlockedPanels(s)).toEqual(["hq", "inbox", "data", "training", "staff"]);

    s = startTraining(s, "nano", "web");
    expect(s.tutorial.active).toBeNull();
    s = driveToCompletion(s);
    expect(s.stats.totalTrained).toBe(1);
    expect(s.tutorial.active).toBe("release");
    // The run took 18+ days, so the Funding panel is open by now.
    expect(getUnlockedPanels(s)).toEqual(
      expect.arrayContaining([
        "hq",
        "data",
        "training",
        "models",
        "leaderboard",
        "staff",
        "funding",
      ]),
    );

    s = markModelRevealed(s, s.models[0].id);
    const released = releaseModel(s, s.models[0].id);
    expect(released.tutorial.completed).toContain("release");
    expect(released.tutorial.active).toBe("momentum");
  });

  it("shows overheating and clears it after cooling changes", () => {
    let s = makeGame(6);
    s.cash = 50_000;
    s = withBasicTutorialDone(s);
    s = upgradePower(s);
    for (let i = 0; i < 3; i += 1) s = buyGpu(s, "t2");
    for (let i = 0; i < 3; i += 1) s = installGpu(s, s.rack.inventory.indexOf("t2"));

    // Jakarta: 30 + 1.8 × 30 = 84°C.
    expect(getMetrics(s).temperatureC).toBeCloseTo(84, 10);
    expect(s.tutorial.active).toBe("overheat");

    s = upgradeCooling(s);
    expect(getMetrics(s).temperatureC).toBeCloseTo(30 + 1.8 * 18, 10);
    expect(s.tutorial.completed).toContain("overheat");
    expect(s.tutorial.active).toBeNull();
  });

  it("shows the breaker tip when overloaded, then clears it after shedding load and resetting", () => {
    let s = makeGame(6);
    s.cash = 50_000;
    s = withBasicTutorialDone(s);
    s = upgradeCooling(s); // isolate the breaker tip from overheating
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = installGpu(s); // T1 0.35 kW
    s = installGpu(s); // T2 → 0.95 kW
    s = installGpu(s); // T2 → 1.55 kW
    s = setBreaker(s, false); // manual off
    expect(s.tutorial.active).toBeNull();
    s = installGpu(s); // third T2 while breaker is off → 2.15 kW, trips
    expect(s.rack.breakerTripped).toBe(true);
    expect(s.tutorial.active).toBe("breaker");

    const skipped = skipTutorialStep(s);
    expect(skipped.tutorial.completed).toContain("breaker");
    expect(skipped.tutorial.active).toBeNull();

    let fixed = toggleGpu(s, s.rack.gpus[1].id);
    fixed = setBreaker(fixed, true);
    expect(fixed.rack.breakerOn).toBe(true);
    expect(fixed.tutorial.completed).toContain("breaker");
    expect(fixed.tutorial.active).toBeNull();
  });

  it("shows the runway tip below 30 days and clears it when cash recovers", () => {
    let s = installGpu(makeGame(6));
    s = withBasicTutorialDone(s);
    s.cash = 100;

    const thin = tick(s);
    expect(getMetrics(thin).runwayDays).toBeLessThan(30);
    expect(thin.tutorial.active).toBe("runway");

    const saved = { ...fork(thin), cash: 5_000 };
    const recovered = tick(saved);
    expect(getMetrics(recovered).runwayDays).toBeGreaterThan(30);
    expect(recovered.tutorial.completed).toContain("runway");
    expect(recovered.tutorial.active).toBeNull();
  });

  it("can turn tips off for good; they stay off across actions and ticks", () => {
    let s = disableTutorial(makeGame(6));
    expect(s.tutorial.disabled).toBe(true);
    expect(disableTutorial(s)).toBe(s);
    s = installGpu(s);
    s = acquireDataset(s, "web");
    s = tick(s);
    expect(s.tutorial.active).toBeNull();
  });

  it("does not re-show a completed condition tip after it triggers again", () => {
    let s = makeGame(6);
    s.cash = 50_000;
    s = withBasicTutorialDone(s);
    s = upgradeCooling(s); // isolate the breaker tip from overheating
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = installGpu(s); // T1
    s = installGpu(s); // T2
    s = installGpu(s); // T2 → 1.55 kW
    s = setBreaker(s, false);
    s = installGpu(s); // third T2 → 2.15 kW, trips
    expect(s.rack.breakerTripped).toBe(true);
    expect(s.tutorial.active).toBe("breaker");

    s = skipTutorialStep(s);
    expect(s.tutorial.completed).toContain("breaker");
    expect(s.tutorial.active).toBeNull();

    // Recover, then trip again by turning a T2 back on while over capacity.
    let again = toggleGpu(s, s.rack.gpus[1].id);
    again = setBreaker(again, true);
    expect(again.rack.breakerTripped).toBe(false);
    expect(again.rack.breakerOn).toBe(true);
    again = toggleGpu(again, again.rack.gpus[1].id);
    expect(again.rack.breakerTripped).toBe(true);
    expect(again.tutorial.active).toBeNull();
  });
});
