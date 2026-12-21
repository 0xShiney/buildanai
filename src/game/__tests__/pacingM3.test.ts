import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import {
  acquireDataset,
  announceModel,
  buyDataCenter,
  buyGpu,
  cancelCloud,
  dismissEnding,
  dismissGoalSummary,
  distillModel,
  getBlockingModal,
  getUnrevealedModel,
  hireCandidate,
  installGpu,
  markModelRevealed,
  redTeamEval,
  releaseModel,
  rentCloud,
  resolveCoup,
  resolveDecision,
  respondIncident,
  runDemoDay,
  runTeaser,
  setBreaker,
  setForcedCollection,
  setFreeServingModel,
  setTrainingShare,
  startTraining,
  tick,
  uninstallGpu,
  upgradeCooling,
  upgradePower,
  type GameState,
} from "../index";
import { makeGame, pumpInbox } from "./testUtils";

const MAX_WAIT_SECONDS_AT_1X = 60;
const MAX_WAIT_DAYS = MAX_WAIT_SECONDS_AT_1X / BALANCE.daySecondsAt1x;

const M3_POLICY = {
  funding: "accept",
  prospect: "decline",
  poach: (state: GameState, pending: { offeredSalary: number }) =>
    state.cash >= Math.max(6_000, pending.offeredSalary * 14),
  worldEvent: (state: GameState, event: { type: string; fine?: number }) =>
    event.type === "dataLawsuit"
      ? state.cash >= (event.fine ?? 0)
        ? ("settle" as const)
        : ("fight" as const)
      : event.type === "gridOutage"
        ? ("sacrificeFree" as const)
        : ("rideOut" as const),
  acquisition: "decline",
  opportunity: "auto",
  research: "spine",
  skipNewTips: true,
} satisfies import("./testUtils").InboxPolicy;

function clearModals(state: GameState): GameState {
  let s = state;
  for (let guard = 0; guard < 800; guard += 1) {
    s = pumpInbox(s, M3_POLICY);
    const modal = getBlockingModal(s);
    if (!modal) return s;
    if (modal === "decision") {
      const pending = s.activeRun!.pendingDecision!;
      s = resolveDecision(
        s,
        pending.kind === "lossSpike" ? "rollback" : "clean",
      );
    } else if (modal === "reveal") {
      s = markModelRevealed(s, getUnrevealedModel(s)!.id);
    } else if (modal === "goal") {
      s = dismissGoalSummary(s);
    } else if (modal === "incident") {
      s = respondIncident(s, s.cash >= 4_000 ? "postmortem" : "deny");
    } else if (modal === "coup") {
      s = resolveCoup(s, "stepAside");
    } else if (modal === "ending") {
      s = dismissEnding(s);
    } else {
      throw new Error(
        `Unexpected ${modal} at day ${s.day}: cash ${s.cash}, users ${s.users}, staff ${s.staff.length}, models ${s.models.length}, hype ${s.hype}`,
      );
    }
  }
  throw new Error("Modals never cleared");
}

function snapshot(s: GameState): string {
  return JSON.stringify({
    models: s.models.length,
    run: s.activeRun?.id ?? null,
    runKind: s.activeRun?.kind ?? null,
    news: s.news.length,
    notices: s.notices.length,
    modal: getBlockingModal(s),
    candidates: s.candidates.map((candidate) => candidate.id).join(","),
    staff: s.staff.length,
    offers: s.fundingOffers.length,
    goal: s.goal.reached,
    dcs: s.regions.map((region) => region.dataCenter?.id ?? "").join(","),
    wars: s.priceWars.length,
    waves: s.openWeightsWaves.length,
    trust: Math.round(s.trust),
    cloud: s.cloudCompute,
  });
}

function trainUntilDone(
  state: GameState,
  observe: (s: GameState) => void,
): GameState {
  let s = state;
  for (let guard = 0; guard < 2_000; guard += 1) {
    s = clearModals(s);
    observe(s);
    if (!s.activeRun) return s;
    s = clearModals(tick(s));
    observe(s);
  }
  throw new Error("Training never completed");
}

function advanceUntil(
  state: GameState,
  predicate: (s: GameState) => boolean,
  observe: (s: GameState) => void,
  options: { keepHype?: boolean; maxDays?: number } = {},
): GameState {
  const { keepHype = false, maxDays = 1_500 } = options;
  let s = state;
  for (let i = 0; i < maxDays; i += 1) {
    s = clearModals(s);
    observe(s);
    if (predicate(s)) return s;
    if (keepHype && s.hype < 50 && s.cash > 3_000) s = runTeaser(s);
    s = clearModals(tick(s));
    observe(s);
  }
  throw new Error("Predicate never became true");
}

describe("M3 pacing playtest", () => {
  it("never waits more than 60 seconds (30 days at 1×) for a new decision across an active M3 run", () => {
    let s = makeGame(2026);
    let lastActionDay = 0;
    let lastSnap = snapshot(s);
    let maxGapDays = 0;
    let maxGapAtDay = 0;
    const observe = (state: GameState) => {
      const next = snapshot(state);
      if (next !== lastSnap) {
        lastSnap = next;
        lastActionDay = state.day;
      }
      const gap = state.day - lastActionDay;
      if (gap > maxGapDays) {
        maxGapDays = gap;
        maxGapAtDay = state.day;
      }
    };
    observe(s);

    // Build an 8-compute HQ rack.
    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    s = installGpu(s);
    s = installGpu(s);
    s = installGpu(s);
    s = acquireDataset(s, "web");
    observe(s);

    // Hire two candidates early (M3 staff costs start immediately).
    for (let i = 0; i < 2 && s.candidates.length > 0 && s.cash > 3_000; i += 1) {
      s = hireCandidate(s, s.candidates[0].id);
      observe(s);
    }

    // First release: teaser + announce + train + red team + release.
    s = runTeaser(s);
    s = announceModel(s, "nano", "web", 14);
    s = startTraining(s, "nano", "web");
    s = trainUntilDone(s, observe);
    let nano = s.models.find((m) => m.tierId === "nano" && m.status === "trained")!;
    const redTeam = redTeamEval(s, nano.id);
    if (redTeam !== s) {
      s = redTeam;
      observe(s);
    }
    nano = s.models.find((m) => m.tierId === "nano" && m.status === "trained")!;
    s = releaseModel(s, nano.id);
    observe(s);
    expect(s.stats.releases).toBe(1);

    // Burst during the launch week: rent one cloud unit for a day, cancel it.
    s = rentCloud(s, 1);
    observe(s);
    s = clearModals(tick(s));
    observe(s);
    s = cancelCloud(s);
    observe(s);

    // Second release: Small on curated, keep a mini for Free. M5 gates Small
    // behind research p3; simulate the RP from early runs so this M3 pacing
    // test stays focused on M3 systems.
    s.research.rp += 200;
    s = pumpInbox(s, M3_POLICY);
    s = acquireDataset(s, "curated");
    if (s.cash >= 2_000) s = runDemoDay(s);
    s = announceModel(s, "small", "curated", 30);
    s = setTrainingShare(s, 90);
    s = startTraining(s, "small", "curated");
    s = trainUntilDone(s, observe);
    const small = s.models.find((m) => m.tierId === "small" && m.status === "trained")!;
    const smallRedTeam = redTeamEval(s, small.id);
    if (smallRedTeam !== s) {
      s = smallRedTeam;
      observe(s);
    }
    s = releaseModel(s, small.id);
    observe(s);

    s = setTrainingShare(s, 80);
    s = distillModel(s, small.id);
    s = trainUntilDone(s, observe);
    const mini = s.models.find((m) => m.status === "mini")!;
    s = setFreeServingModel(s, mini.id);
    s = setTrainingShare(s, 50);
    observe(s);

    // Expand compute when cash allows, answering a rival DC if one appears.
    const maybeBuyDc = (state: GameState): GameState => {
      let next = state;
      if (
        next.cash >= 60_000 &&
        next.regions.every((region) => region.id === "asia" || !region.dataCenter)
      ) {
        next = buyDataCenter(next, "europe");
        observe(next);
      }
      return next;
    };
    s = maybeBuyDc(s);

    // Grow to the 2,000-user funding round, then to the 8,000-user goal.
    s = advanceUntil(
      s,
      (state) =>
        state.fundingOffers.some(
          (offer) => offer.roundId === "seed" && offer.status === "accepted",
        ),
      observe,
      { keepHype: true },
    );
    s = maybeBuyDc(s);

    s = buyGpu(s, "t2");
    s = buyGpu(s, "t2");
    const t1 = s.rack.gpus.find((gpu) => gpu.tier === "t1");
    if (t1) s = uninstallGpu(s, t1.id);
    for (let i = 0; i < 2; i += 1) {
      const index = s.rack.inventory.indexOf("t2");
      if (index >= 0) s = installGpu(s, index);
    }
    if (s.rack.breakerTripped) {
      s = upgradePower(s);
      s = upgradeCooling(s);
      s = setBreaker(s, true);
    }
    observe(s);

    // Exercise the forced-collection trap briefly, then climb out.
    s = setForcedCollection(s, true);
    const trustBeforeForced = s.trust;
    for (let i = 0; i < 3; i += 1) {
      s = clearModals(tick(s));
      observe(s);
    }
    s = setForcedCollection(s, false);
    expect(s.trust).toBeLessThan(trustBeforeForced);
    observe(s);

    s = advanceUntil(s, (state) => state.goal.reached, observe, {
      keepHype: true,
    });
    s = clearModals(s);

    // 60 seconds at 1× = 30 days. This run's longest gap was 6 days.
    // Leave a small margin for a launch day.
    expect(
      maxGapDays,
      `longest wait ${maxGapDays} days ending at day ${maxGapAtDay}`,
    ).toBeLessThanOrEqual(MAX_WAIT_DAYS);
    expect(maxGapAtDay).toBeGreaterThan(0);
    expect(s.goal.reached).toBe(true);
    expect(s.stats.incidents).toBeGreaterThanOrEqual(0);
    // Sanity: the run actually used M3 systems.
    expect(s.staff.length).toBeGreaterThanOrEqual(2);
    expect(s.stats.redTeamEvals).toBeGreaterThanOrEqual(1);
    expect(s.stats.cloudDays).toBeGreaterThanOrEqual(1);
  });
});
