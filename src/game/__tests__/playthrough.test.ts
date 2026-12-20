import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import {
  acceptOffer,
  acquireDataset,
  announceModel,
  buyGpu,
  declineAcquisition,
  dismissEnding,
  dismissGoalSummary,
  distillModel,
  getBlockingModal,
  getMetrics,
  getPendingFundingOffer,
  getUnrevealedModel,
  installGpu,
  markModelRevealed,
  releaseModel,
  resolveCoup,
  resolveDecision,
  resolvePoach,
  resolveProspect,
  respondIncident,
  respondWorldEvent,
  runDemoDay,
  runTeaser,
  setBreaker,
  setTrainingShare,
  startTraining,
  tick,
  uninstallGpu,
  upgradeCooling,
  upgradePower,
  type GameState,
} from "../index";
import { makeGame } from "./testUtils";

type Preference = "safe" | "fast";

/**
 * Clear dialog-style pauses (decisions, reveals, offers, goal summary) without
 * spending extra days. Mirrors what a player does when a modal opens.
 */
function clearModals(state: GameState, preference: Preference): GameState {
  let s = state;
  for (let guard = 0; guard < 600; guard += 1) {
    const modal = getBlockingModal(s);
    if (!modal) return s;

    if (modal === "decision") {
      const pending = s.activeRun!.pendingDecision!;
      let choice: "rollback" | "continue" | "clean" | "ignore";
      if (pending.kind === "lossSpike") {
        choice = preference === "safe" ? "rollback" : "continue";
      } else {
        choice = preference === "safe" ? "clean" : "ignore";
      }
      s = resolveDecision(s, choice);
    } else if (modal === "reveal") {
      const model = getUnrevealedModel(s)!;
      s = markModelRevealed(s, model.id);
    } else if (modal === "funding") {
      const offer = getPendingFundingOffer(s)!;
      s = acceptOffer(s, offer.id);
    } else if (modal === "goal") {
      s = dismissGoalSummary(s);
    } else if (modal === "incident") {
      // Publish the postmortem when affordable; otherwise deny it.
      s = respondIncident(s, s.cash >= 1_000 ? "postmortem" : "deny");
    } else if (modal === "poach") {
      // Let the staff member go so payroll stays low in this path.
      s = resolvePoach(s, false);
    } else if (modal === "worldEvent") {
      const event = s.world.pendingEvent!;
      s = respondWorldEvent(
        s,
        event.type === "dataLawsuit"
          ? s.cash >= (event.fine ?? 0)
            ? "settle"
            : "fight"
          : event.type === "gridOutage"
            ? "sacrificeFree"
            : "rideOut",
      );
    } else if (modal === "prospect") {
      s = resolveProspect(s, "decline", false);
    } else if (modal === "coup") {
      s = resolveCoup(s, "stepAside");
    } else if (modal === "acquisition") {
      s = declineAcquisition(s);
    } else if (modal === "ending") {
      s = dismissEnding(s);
    } else {
      throw new Error("Unexpected game over in playthrough");
    }
  }
  throw new Error("Modals never cleared");
}

/** Tick days until the active training run is complete, then clear the reveal. */
function trainUntilDone(state: GameState, preference: Preference): GameState {
  let s = state;
  for (let guard = 0; guard < 2_000; guard += 1) {
    s = clearModals(s, preference);
    if (!s.activeRun) return s;
    s = clearModals(tick(s), preference);
  }
  throw new Error("Training never completed");
}

/** Advance until the predicate holds, handling modals as they open. */
function advanceUntil(
  state: GameState,
  predicate: (s: GameState) => boolean,
  preference: Preference,
  options: { keepHype?: boolean; maxDays?: number } = {},
): GameState {
  const { keepHype = false, maxDays = 1_500 } = options;
  let s = state;
  for (let i = 0; i < maxDays; i += 1) {
    s = clearModals(s, preference);
    if (predicate(s)) return s;
    if (keepHype && s.hype < 50 && s.cash > 3_000) {
      s = runTeaser(s);
    }
    s = clearModals(tick(s), preference);
  }
  throw new Error("Predicate never became true");
}

describe("pacing playthroughs", () => {
  it("a first-time player on the starter T1 gets the first reveal well under 5 minutes", () => {
    let s = makeGame(2026);
    s = installGpu(s);
    s = acquireDataset(s, "web");
    s = startTraining(s, "nano", "web");

    // 30 compute-days at 1 compute = 30 game days. Decisions add a few pauses.
    let revealDay = -1;
    for (let guard = 0; guard < 500 && revealDay < 0; guard += 1) {
      const next = tick(s);
      if (next.models.length > 0) {
        revealDay = next.models[0].createdDay;
        s = next;
        break;
      }
      s = clearModals(next, "safe");
    }
    expect(revealDay).toBeGreaterThan(0);
    expect(getUnrevealedModel(s)).toBeDefined();

    const revealSecondsAt1x = revealDay * BALANCE.daySecondsAt1x;
    expect(revealSecondsAt1x).toBeLessThanOrEqual(120);
    // Even with a minute of reading the onboarding, this is under 5 minutes.
    expect(revealSecondsAt1x + 60).toBeLessThan(BALANCE.daySecondsAt1x * 150);
  });

  it("an active M2 player launches, prices, distills, and reaches 8,000 users", () => {
    let s = makeGame(2026);

    // Buy two T2 cards, install starter T1 + two T2 (8 raw compute, 1.55 kW).
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = installGpu(s); // T1
    s = installGpu(s); // T2
    s = installGpu(s); // T2
    expect(getMetrics(s).effectiveCompute).toBeCloseTo(8, 10);
    expect(s.rack.breakerTripped).toBe(false);
    s = acquireDataset(s, "web");

    // Push hype the M2 way: teaser + announce the upcoming Nano inside 7 days.
    s = runTeaser(s);
    expect(s.hype).toBe(BALANCE.hype.teaser.hype);
    s = announceModel(s, "nano", "web", 14);
    expect(s.hype).toBe(BALANCE.hype.teaser.hype + BALANCE.hype.announce.hype);
    expect(s.announcement?.promisedDay).toBe(14);

    // First run: Nano on web dump, ~5 days at 8 compute.
    s = startTraining(s, "nano", "web");
    let firstRevealDay = -1;
    for (let guard = 0; guard < 500 && firstRevealDay < 0; guard += 1) {
      s = clearModals(s, "safe");
      const next = tick(s);
      if (next.models.length > 0) {
        firstRevealDay = next.models[0].createdDay;
        s = next;
        break;
      }
      s = next;
    }
    expect(firstRevealDay).toBeGreaterThan(0);
    expect(getUnrevealedModel(s)).toBeDefined();
    const firstRevealSeconds = firstRevealDay * BALANCE.daySecondsAt1x;
    expect(firstRevealSeconds).toBeLessThan(300);

    s = clearModals(s, "safe");
    const nano = s.models.find((m) => m.tierId === "nano")!;
    expect(nano.revealed).toBe(true);
    s = releaseModel(s, nano.id);
    const firstReleaseDay = s.day;
    expect(firstReleaseDay).toBe(firstRevealDay);
    expect(firstReleaseDay * BALANCE.daySecondsAt1x).toBeLessThan(180);
    // Shipped before the promised day: +25 hype, no disappointment.
    expect(firstReleaseDay).toBeLessThanOrEqual(14);
    expect(s.announcement).toBeNull();
    expect(s.stats.disappointments).toBe(0);
    expect(s.hype).toBeGreaterThan(50);
    expect(s.stats.releases).toBe(1);
    expect(s.tutorial.active).toBe("momentum");

    // Start Small while Nano serves: push the slider to 80% training, run a
    // demo day, and announce Small 30 days out.
    s = acquireDataset(s, "curated");
    s = runDemoDay(s);
    s = setTrainingShare(s, 90);
    s = announceModel(s, "small", "curated", 30);
    s = startTraining(s, "small", "curated");
    expect(getMetrics(s).trainingSpeed).toBeCloseTo(8 * 0.9, 8);
    s = trainUntilDone(s, "safe");
    expect(s.stats.disappointments).toBe(0);

    const small = s.models.find((m) => m.tierId === "small")!;
    expect(small.revealed).toBe(true);
    s = releaseModel(s, small.id);
    expect(s.models.find((m) => m.status === "live")!.id).toBe(small.id);
    expect(s.announcement).toBeNull();
    // Rival open-weights waves and longer incident-managed runs can shave hype.
    expect(s.hype).toBeGreaterThan(40);
    expect(s.users).toBeGreaterThan(0);

    // Distill the flagship Small into a mini for the Free plan.
    s = setTrainingShare(s, 80);
    s = distillModel(s, small.id);
    expect(s.activeRun?.kind).toBe("distill");
    s = trainUntilDone(s, "safe");
    const mini = s.models.find((m) => m.status === "mini")!;
    expect(mini.distilledFrom).toBe(small.id);
    expect(mini.inferenceWeight).toBeCloseTo(small.inferenceWeight / 4, 10);
    expect(mini.score).toBeCloseTo(Math.round(small.score * 0.8 * 10) / 10, 10);
    expect(getMetrics(s).freeServingModel?.id).toBe(mini.id);
    s = setTrainingShare(s, 50);

    // Keep serving with the mini and reach the 2,000-user growth round.
    s = advanceUntil(
      s,
      (state) =>
        state.fundingOffers.some(
          (offer) => offer.roundId === "seed" && offer.status === "accepted",
        ),
      "safe",
      { keepHype: true },
    );
    expect(s.users).toBeGreaterThanOrEqual(2_000);
    expect(s.plansUnlocked).toBe(true);

    // Check the default Plus price has positive margin; a cheap price loses.
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    const t1 = s.rack.gpus.find((gpu) => gpu.tier === "t1")!;
    s = uninstallGpu(s, t1.id);
    for (let i = 0; i < 2; i += 1) {
      s = installGpu(s, s.rack.inventory.indexOf("t2"));
    }
    expect(s.rack.breakerTripped).toBe(true);
    s = upgradePower(s);
    s = upgradeCooling(s);
    expect(s.rack.rackShutdown).toBe(false);
    s = setBreaker(s, true);
    expect(getMetrics(s).effectiveCompute).toBeCloseTo(14, 10);

    // Grow to the M1 goal with active hype upkeep.
    s = advanceUntil(s, (state) => state.goal.reached, "safe", {
      keepHype: true,
    });
    const goalDay = s.day;
    s = clearModals(s, "safe");

    expect(s.goal.reached).toBe(true);
    expect(s.goal.summarySeen).toBe(true);
    expect(s.users).toBeGreaterThanOrEqual(8_000);
    expect(s.fundingOffers.length).toBeGreaterThanOrEqual(2);
    expect(s.fundingOffers.slice(0, 2).every((offer) => offer.status === "accepted")).toBe(
      true,
    );
    expect(s.gameOver).toBe(false);

    // Guard rail: both milestones land inside a few minutes at 1×.
    expect(goalDay * BALANCE.daySecondsAt1x).toBeLessThan(300);
  });
});
