import { describe, expect, it } from "vitest";
import { BOARD, FUNDING, FUNDING_ROUNDS } from "../../data/m4";
import {
  acceptAcquisition,
  acceptOffer,
  announceModel,
  canTriggerCoup,
  declineAcquisition,
  declineOffer,
  getActiveKpiOffer,
  getBlockingModal,
  getCoupFightChance,
  getCurrentOffer,
  getCurrentRound,
  getPendingFundingOffer,
  getPromiseTarget,
  getValuation,
  pitchFunding,
  processBoardCheck,
  resolveCoup,
  setTrainingShare,
  tick,
  triggerDisappointment,
  type GameState,
} from "../index";
import { addModel, fork, makeModelRecord } from "./testUtils";
import { quietLab } from "./m4Utils";

function withLiveUsers(s: GameState, users: number): GameState {
  const next = addModel(
    s,
    makeModelRecord(s, "nano", "live", { score: 50, userCap: 100_000 }),
  );
  next.users = users;
  return next;
}

function nextId(s: GameState): number {
  const id = s.nextEventId;
  s.nextEventId += 1;
  return id;
}

/** Queue the daily funding check (quietLab clears the event queue). */
function withFundingCheck(s: GameState): GameState {
  s.events.push({ id: nextId(s), day: s.day + 1, type: "funding_check" });
  return s;
}

describe("funding rounds and KPIs", () => {
  it("runs preseed → seed → A → B with the data-defined cash and equity", () => {
    expect(FUNDING_ROUNDS.map((r) => r.id)).toEqual([
      "preseed",
      "seed",
      "a",
      "b",
    ]);
    expect(FUNDING_ROUNDS.map((r) => [r.cash, r.equity])).toEqual([
      [50_000, 0.1],
      [250_000, 0.15],
      [1_000_000, 0.18],
      [5_000_000, 0.12],
    ]);
  });

  it("sends preseed at 300 users with a users KPI and a 60–90 day deadline", () => {
    let s = quietLab();
    s = withLiveUsers(s, 400);
    s.cash = 50_000;
    expect(getCurrentRound(s)?.id).toBe("preseed");
    const d1 = tick(withFundingCheck(s));
    const offer = getPendingFundingOffer(d1)!;
    expect(offer.roundId).toBe("preseed");
    expect(offer.amount).toBe(50_000);
    expect(offer.equity).toBe(0.1);
    expect(offer.kpi.kind).toBe("users");
    expect(offer.kpi.target).toBeGreaterThanOrEqual(1_000);
    expect(offer.kpi.target).toBe(Math.max(1_000, Math.round(offer.kpi.startValue * 3)));
    expect(offer.kpi.deadlineDays).toBeGreaterThanOrEqual(60);
    expect(offer.kpi.deadlineDays).toBeLessThanOrEqual(90);
    // M5: funding offers are actionable inbox items and never pause the game.
    expect(getBlockingModal(d1)).toBeNull();
    expect(
      d1.inbox.some((thread) => thread.kind === "funding" && thread.status === "open"),
    ).toBe(true);

    const accepted = acceptOffer(d1, offer.id);
    expect(accepted.cash).toBeCloseTo(d1.cash + 50_000, 2);
    expect(accepted.equity).toBeCloseTo(0.9, 6);
    expect(accepted.roundIndex).toBe(1);
    const live = getActiveKpiOffer(accepted)!;
    expect(live.kpi.deadlineDay).toBe(accepted.day + offer.kpi.deadlineDays);
    expect(getBlockingModal(accepted)).toBeNull();

    // The seed arrives at 8,000 users or $1,500 daily revenue.
    let seedState = fork(accepted);
    seedState.users = 10_000;
    seedState.events = [];
    seedState = tick(withFundingCheck(seedState));
    expect(getCurrentRound(seedState)?.id).toBe("seed");
    expect(getPendingFundingOffer(seedState)?.amount).toBe(250_000);
  });

  it("pitching early gives ×0.8 cash and ×1.25 equity", () => {
    const s = quietLab();
    s.cash = 50_000;
    expect(getCurrentOffer(s)).toBeUndefined();
    const pitched = pitchFunding(s);
    const offer = getCurrentOffer(pitched)!;
    expect(offer.pitched).toBe(true);
    expect(offer.amount).toBe(40_000);
    expect(offer.equity).toBeCloseTo(0.125, 6);
    expect(pitched.stats.pitches).toBe(1);
    // Only one offer per round.
    expect(pitchFunding(pitched)).toBe(pitched);
    expect(acceptOffer(pitched, offer.id).cash).toBeCloseTo(s.cash + 40_000, 2);
  });

  it("hits a KPI: board trust +15 and the next round cash ×1.25", () => {
    let s = quietLab();
    s = withLiveUsers(s, 400);
    s.cash = 50_000;
    s = tick(withFundingCheck(s));
    const offer = getPendingFundingOffer(s)!;
    let accepted = acceptOffer(s, offer.id);
    accepted = fork(accepted);
    accepted.users = 5_000;
    accepted.events = [
      { id: nextId(accepted), day: accepted.day + 1, type: "kpi_check" },
    ];
    const after = tick(accepted);
    const resolved = after.fundingOffers.find((o) => o.id === offer.id)!;
    expect(resolved.kpiResult).toBe("hit");
    expect(after.stats.kpisHit).toBe(1);
    expect(after.boardTrust).toBe(50 + FUNDING.hitBoardTrust);
    expect(after.pendingTerms.cashMult).toBe(FUNDING.hitCashMult);

    // Next round's cash carries the +25%: 250,000 × 1.25 = 312,500 → $313k.
    const next = fork(after);
    next.users = 10_000;
    next.events = [];
    const offered = tick(withFundingCheck(next));
    const seed = getPendingFundingOffer(offered)!;
    expect(seed.roundId).toBe("seed");
    expect(seed.amount).toBe(313_000);
  });

  it("misses a KPI: board trust −20 and the next round is a down round", () => {
    let s = quietLab();
    s = withLiveUsers(s, 400);
    s.cash = 50_000;
    s = tick(withFundingCheck(s));
    const offer = getPendingFundingOffer(s)!;
    let accepted = acceptOffer(s, offer.id);
    accepted = fork(accepted);
    const acceptedOffer = accepted.fundingOffers.find((o) => o.id === offer.id)!;
    accepted.day = acceptedOffer.kpi.deadlineDay!;
    accepted.events = [
      { id: nextId(accepted), day: accepted.day, type: "kpi_check" },
    ];
    const after = tick(accepted);
    const resolved = after.fundingOffers.find((o) => o.id === offer.id)!;
    expect(resolved.kpiResult).toBe("miss");
    expect(after.stats.kpisMissed).toBe(1);
    expect(after.boardTrust).toBe(50 - FUNDING.missBoardTrust);
    expect(after.pendingTerms).toEqual({
      cashMult: FUNDING.missCashMult,
      equityMult: FUNDING.missEquityMult,
    });
    expect(after.events.some((e) => e.type === "board_check")).toBe(true);

    // A down seed round: cash ×0.6, equity ×1.5.
    const next = fork(after);
    next.users = 10_000;
    next.events = [];
    // Clear the resolved KPI so only funding evaluation matters.
    next.fundingOffers = next.fundingOffers.map((o) =>
      o.id === offer.id ? { ...o, kpiResult: "miss" as const, resolvedDay: after.day } : o,
    );
    const offered = tick(withFundingCheck(next));
    const seed = getPendingFundingOffer(offered)!;
    expect(seed.roundId).toBe("seed");
    expect(seed.amount).toBe(Math.round((250_000 * 0.6) / 1_000) * 1_000);
    expect(seed.equity).toBeCloseTo(0.15 * 1.5, 6);
  });

  it("caps the hit bonus at ×1.5 and parks a declined offer for 10 days", () => {
    let s = quietLab();
    s.pendingTerms = { cashMult: 1.4, equityMult: 1 };
    let offerId = "";
    for (const kind of ["users", "revenue"] as const) {
      s = fork(s);
      s.users = 5_000;
      s.plans.plusUsers = 2_000;
      s.plans.plusPrice = 30;
      const accepted = {
        id: `offer-hit-${kind}`,
        roundId: "preseed" as const,
        amount: 1_000,
        equity: 0.01,
        kpi: {
          kind,
          target: 1,
          deadlineDays: 30,
          startValue: 0,
          deadlineDay: s.day + 30,
        },
        status: "accepted" as const,
        createdDay: s.day,
      };
      s.fundingOffers = [accepted];
      s.events = [{ id: nextId(s), day: s.day + 1, type: "kpi_check" }];
      s = tick(s);
    }
    expect(s.pendingTerms.cashMult).toBe(FUNDING.hitCashMultCap);

    // Declining parks the offer for 10 days.
    const parkedState = quietLab();
    parkedState.cash = 50_000;
    const pitched = pitchFunding(parkedState);
    const offer = getCurrentOffer(pitched)!;
    offerId = offer.id;
    const declined = declineOffer(pitched, offerId);
    const parked = declined.fundingOffers.find((o) => o.id === offerId)!;
    expect(parked.status).toBe("declined");
    expect(parked.expiresAt).toBe(declined.day + FUNDING.offerExpiryDays);
    expect(getBlockingModal(declined)).toBeNull();
    // It can still be accepted while parked.
    expect(acceptOffer(declined, offerId).stats.fundingRaised).toBe(40_000);
  });
});

describe("board trust and the coup", () => {
  it("fires once per save when trust < 30 and the lab is late enough", () => {
    const s = quietLab();
    s.boardTrust = 29;
    expect(canTriggerCoup(s)).toBe(false); // garage stage, day 0
    s.stage = "scaleUp";
    expect(canTriggerCoup(s)).toBe(true);

    s.pendingCoup = { id: "coup-1" };
    s.coupUsed = true;
    expect(canTriggerCoup(s)).toBe(false);

    // Day 90 qualifies even from the garage.
    const late = quietLab();
    late.boardTrust = 10;
    late.day = BOARD.coupMinDay;
    expect(canTriggerCoup(late)).toBe(true);
    late.boardTrust = BOARD.coupThreshold;
    expect(canTriggerCoup(late)).toBe(false);
  });

  it("processBoardCheck opens the coup dialog on a board check", () => {
    const s = quietLab();
    s.boardTrust = 20;
    s.stage = "scaleUp";
    s.cash = 1_000_000;
    processBoardCheck(s);
    expect(s.pendingCoup).not.toBeNull();
    expect(s.coupUsed).toBe(true);
    expect(s.stats.coups).toBe(1);
    expect(getBlockingModal(s)).toBe("coup");
    expect(s.news.some((n) => n.type === "coup")).toBe(true);
    // It does not fire twice.
    s.pendingCoup = null;
    s.boardTrust = 5;
    processBoardCheck(s);
    expect(s.pendingCoup).toBeNull();
  });

  it("step aside: 30 days of auto-pilot, then trust 45", () => {
    const s = quietLab();
    s.boardTrust = 10;
    s.stage = "scaleUp";
    s.cash = 10_000_000;
    s.users = 10_000;
    s.pendingCoup = { id: "coup-1" };
    s.coupUsed = true;
    const out = resolveCoup(s, "stepAside");
    expect(out.pendingCoup).toBeNull();
    expect(out.autopilotDays).toBe(BOARD.stepAsideDays);
    expect(out.trainingShare).toBe(50);

    // During auto-pilot the player cannot announce or move the slider.
    expect(announceModel(out, "small", "web", 30)).toBe(out);
    expect(setTrainingShare(out, 90)).toBe(out);

    let t = out;
    for (let i = 0; i < BOARD.stepAsideDays; i += 1) {
      t = tick(t);
      // Keep the board check from re-opening anything unexpected.
      expect(t.pendingCoup).toBeNull();
    }
    expect(t.autopilotDays).toBe(0);
    expect(t.boardTrust).toBe(BOARD.stepAsideTrust);
  });

  it("promise: double the usual KPI; hit gives trust 60, miss forces an acquisition", () => {
    const base = quietLab();
    base.users = 1_000;
    base.stage = "scaleUp";
    base.boardTrust = 10;
    const target = getPromiseTarget(base);
    expect(target.kind).toBe("users");
    const promised = resolveCoup(
      { ...fork(base), pendingCoup: { id: "coup-1" }, coupUsed: true },
      "promise",
    );
    expect(promised.coupPromise).not.toBeNull();
    expect(promised.coupPromise!.target).toBeGreaterThan(1_000);
    expect(promised.coupPromise!.deadlineDay).toBe(promised.day + BOARD.promiseDays);

    // Hit: raise users past the target, then tick through the check.
    let hit = fork(promised);
    hit.users = promised.coupPromise!.target;
    hit.events = [
      { id: nextId(hit), day: hit.day + 1, type: "coup_promise_check" },
    ];
    hit = tick(hit);
    expect(hit.coupPromise).toBeNull();
    expect(hit.boardTrust).toBe(BOARD.promiseTrust);
    expect(hit.pendingAcquisition).toBeNull();

    // Miss: let the deadline pass without hitting the target.
    let miss = fork(promised);
    miss.cash = 100_000;
    miss.day = promised.coupPromise!.deadlineDay!;
    miss.events = [
      { id: nextId(miss), day: miss.day, type: "coup_promise_check" },
    ];
    miss = tick(miss);
    expect(miss.coupPromise).toBeNull();
    expect(miss.boardTrust).toBe(BOARD.min + 0 + (10 - BOARD.promiseMissPenalty));
    expect(miss.pendingAcquisition).not.toBeNull();
    expect(miss.pendingAcquisition!.forced).toBe(true);
    expect(miss.pendingAcquisition!.amount).toBe(
      Math.max(
        BOARD.acquisition.minAmount,
        Math.round(getValuation(miss) * BOARD.acquisition.forcedValuationFactor + miss.cash),
      ),
    );
  });

  it("fight: chance = 0.5 + 0.15 × (hype + trust + score − 150)%, clamped 20–80%; win → 55, lose → forced acquisition", () => {
    const s = quietLab();
    s.hype = 50;
    s.trust = 50;
    s.stats.bestScore = 50;
    expect(getCoupFightChance(s)).toBeCloseTo(0.5, 10);
    s.hype = 100;
    s.trust = 100;
    s.stats.bestScore = 100;
    // 0.5 + 0.15 × (3 − 1.5) = 0.725
    expect(getCoupFightChance(s)).toBeCloseTo(0.725, 10);
    s.hype = 0;
    s.trust = 0;
    s.stats.bestScore = 0;
    // 0.5 + 0.15 × (−1.5) = 0.275
    expect(getCoupFightChance(s)).toBeCloseTo(0.275, 10);

    let wins = 0;
    let losses = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const a = quietLab(seed);
      a.hype = 60;
      a.trust = 60;
      a.stats.bestScore = 60;
      a.boardTrust = 10;
      a.stage = "scaleUp";
      a.cash = 200_000;
      a.pendingCoup = { id: "coup-1" };
      a.coupUsed = true;
      const out = resolveCoup(a, "fight");
      if (out.pendingAcquisition) {
        losses += 1;
        expect(out.pendingAcquisition.forced).toBe(true);
        expect(out.notices.some((n) => n.key === "board.fightLost")).toBe(true);
      } else {
        wins += 1;
        expect(out.boardTrust).toBe(BOARD.fightTrust);
        expect(out.notices.some((n) => n.key === "board.fightWon")).toBe(true);
      }
    }
    expect(wins).toBeGreaterThan(10);
    expect(losses).toBeGreaterThan(10);
  });

  it("acquisition: offer when runway < 15 days; accept soft-loses to sandbox, decline sets a 30-day cooldown", () => {
    const s = quietLab(3);
    s.stage = "scaleUp";
    s.cash = 100; // runway well under 15 days
    s.users = 2_000;
    s.boardTrust = 60;
    processBoardCheck(s);
    expect(s.pendingAcquisition).not.toBeNull();
    expect(s.pendingAcquisition!.forced).toBe(false);
    expect(s.pendingAcquisition!.amount).toBe(
      Math.max(
        BOARD.acquisition.minAmount,
        Math.round(getValuation(s) * BOARD.acquisition.valuationFactor + s.cash),
      ),
    );
    expect(getBlockingModal(s)).toBeNull();
    expect(
      s.inbox.some((thread) => thread.kind === "acquisition" && thread.status === "open"),
    ).toBe(true);

    const accepted = acceptAcquisition(s);
    expect(accepted.mode).toBe("sandbox");
    expect(accepted.ending).toBe("safe");
    expect(accepted.endingSeen).toBe(false);
    expect(accepted.cash).toBeCloseTo(s.cash + s.pendingAcquisition!.amount, 2);
    expect(accepted.pendingAcquisition).toBeNull();
    // Sandbox cannot IPO or get another acquisition offer.
    expect(accepted.pendingCoup).toBeNull();
    processBoardCheck(accepted);
    expect(accepted.pendingAcquisition).toBeNull();

    const declined = declineAcquisition(s);
    expect(declined.pendingAcquisition).toBeNull();
    expect(declined.mode).toBe("normal");
    expect(declined.ending).toBeNull();
    expect(declined.lastAcquisitionDay).toBe(declined.day);
    declineAcquisition(declined);
    processBoardCheck(declined);
    expect(declined.pendingAcquisition).toBeNull(); // cooldown
  });

  it("disappointment costs 10 board trust as well as 15 user trust", () => {
    const s = quietLab();
    s.models.push(
      makeModelRecord(s, "nano", "live", { score: 50, userCap: 100_000 }),
    );
    s.trust = 80;
    s.boardTrust = 60;
    triggerDisappointment(s);
    expect(s.trust).toBe(80 - 15);
    expect(s.boardTrust).toBe(60 - BOARD.disappointmentPenalty);
    expect(s.disappointment.churn).toBeGreaterThan(0);
  });
});

