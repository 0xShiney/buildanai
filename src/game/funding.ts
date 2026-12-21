import { BOARD, FUNDING, FUNDING_ROUNDS, type FundingRoundDef } from "../data/m4";
import { INBOX_ADDRESS, INVESTOR_PERSONAS } from "../data/m5";
import { getMetrics } from "./derived";
import { enqueueEvent, pushNotice, roundMoney } from "./events";
import {
  addInboxMessage,
  emailAddress,
  findOpenInboxThread,
  pushInboxThread,
  resolveInboxThread,
} from "./inbox";
import { EPSILON, nextBetween, nextRandom } from "./rng";
import { cloneState } from "./state";
import { completeTutorialStep, syncTutorial } from "./tutorial";
import { clampBoardTrust, getValuation } from "./stages";
import type { FundingKpi, FundingOffer, GameState, KpiKind } from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function kpiTargetText(kind: KpiKind, target: number): string {
  if (kind === "revenue") return `$${Math.round(target).toLocaleString("en-US")}`;
  if (kind === "score") return target.toFixed(1);
  return Math.round(target).toLocaleString("en-US");
}

function offerThreadParams(offer: FundingOffer): Record<string, string | number> {
  const persona = INVESTOR_PERSONAS[offer.roundId];
  return {
    nameKey: persona.nameKey,
    firmKey: persona.firmKey,
    roundKey: `funding.round.${offer.roundId}`,
    amount: `$${Math.round(offer.amount).toLocaleString("en-US")}`,
    equity: Math.round(offer.equity * 100),
    kpiKey: `inbox.kpi.${offer.kpi.kind}`,
    target: kpiTargetText(offer.kpi.kind, offer.kpi.target),
    days: offer.kpi.deadlineDays,
  };
}

function threadParamsFor(state: GameState, offer: FundingOffer): Record<string, string | number> {
  const base = offerThreadParams(offer);
  const deadline =
    offer.expiresAt !== undefined
      ? Math.max(0, offer.expiresAt - state.day)
      : FUNDING.offerExpiryDays;
  return { ...base, offerDays: deadline };
}

function pushFundingThread(state: GameState, offer: FundingOffer): void {
  if (findOpenInboxThread(state, "funding", offer.id)) return;
  const params = threadParamsFor(state, offer);
  pushInboxThread(state, {
    kind: "funding",
    refId: offer.id,
    address: emailAddress(state, INBOX_ADDRESS.contact),
    fromKey: INVESTOR_PERSONAS[offer.roundId].nameKey,
    subjectKey: "inbox.funding.subject",
    signatureKey: "inbox.signature.investor",
    bodyKey: "inbox.funding.body",
    params,
    deadlineDay: offer.expiresAt,
  });
}

/** Migration helper: make sure a pending offer has its inbox thread. */
export function ensureFundingThread(state: GameState, offer: FundingOffer): void {
  pushFundingThread(state, offer);
}

function sendFundingMessage(
  state: GameState,
  offer: FundingOffer,
  bodyKey: string,
  extra: Record<string, string | number> = {},
): void {
  const thread = findOpenInboxThread(state, "funding", offer.id);
  if (!thread) return;
  thread.params = threadParamsFor(state, offer);
  addInboxMessage(state, thread.id, {
    fromKey: thread.fromKey,
    bodyKey,
    params: { ...thread.params, ...extra },
  });
}

/** Current value of a KPI kind. */
export function getKpiValue(state: GameState, kind: KpiKind): number {
  if (kind === "users") return state.users;
  if (kind === "revenue") return getMetrics(state).dailyRevenue;
  return state.stats.bestScore;
}

export function getRoundDef(index: number): FundingRoundDef | undefined {
  return FUNDING_ROUNDS[index];
}

export function getCurrentRound(state: GameState): FundingRoundDef | undefined {
  return getRoundDef(state.roundIndex);
}

/** The accepted offer with an unresolved KPI, if any. */
export function getActiveKpiOffer(state: GameState): FundingOffer | undefined {
  return state.fundingOffers.find(
    (offer) =>
      offer.status === "accepted" &&
      offer.kpiResult === undefined &&
      offer.kpi.deadlineDay !== undefined,
  );
}

/** The pending or parked offer for the current round, if any. */
export function getCurrentOffer(state: GameState): FundingOffer | undefined {
  const round = getCurrentRound(state);
  if (!round) return undefined;
  return state.fundingOffers.find(
    (offer) =>
      offer.roundId === round.id &&
      (offer.status === "pending" || offer.status === "declined"),
  );
}

/** KPI target: max(min, current × mult) for users/revenue, or current + delta. */
export function computeKpiTarget(state: GameState, def: FundingRoundDef): number {
  const current = getKpiValue(state, def.kpi.kind);
  if (def.kpi.kind === "score") {
    return Math.round(Math.max(def.kpi.min, current + (def.kpi.delta ?? 0)));
  }
  return Math.round(Math.max(def.kpi.min, current * (def.kpi.mult ?? 1)));
}

function buildKpi(state: GameState, def: FundingRoundDef): FundingKpi {
  return {
    kind: def.kpi.kind,
    target: computeKpiTarget(state, def),
    deadlineDays: Math.round(
      nextBetween(state, def.deadlineMin, def.deadlineMax),
    ),
    startValue: Math.round(getKpiValue(state, def.kpi.kind)),
  };
}

/** Create a pending offer for the current round and consume pending terms. */
function createOffer(
  state: GameState,
  def: FundingRoundDef,
  pitched: boolean,
): FundingOffer {
  const terms = state.pendingTerms;
  let amount = def.cash * terms.cashMult;
  let equity = def.equity * terms.equityMult;
  if (pitched) {
    amount *= FUNDING.pitchCashMult;
    equity *= FUNDING.pitchEquityMult;
  }
  equity = clamp(equity, 0, FUNDING.maxEquityAsk);
  amount = Math.round(amount / 1_000) * 1_000;

  const offer: FundingOffer = {
    id: `offer-${state.nextId}`,
    roundId: def.id,
    amount,
    equity: Math.round(equity * 1000) / 1000,
    kpi: buildKpi(state, def),
    status: "pending",
    createdDay: state.day,
    expiresAt: state.day + FUNDING.offerExpiryDays,
    ...(pitched ? { pitched: true } : {}),
  };
  state.nextId += 1;
  state.fundingOffers.push(offer);
  state.pendingTerms = { cashMult: 1, equityMult: 1 };
  pushFundingThread(state, offer);
  enqueueEvent(state, {
    type: "funding_expire",
    day: offer.expiresAt ?? state.day + FUNDING.offerExpiryDays,
    offerId: offer.id,
  });
  return offer;
}

function arrivalMet(state: GameState, def: FundingRoundDef): boolean {
  const a = def.arrival;
  const metrics = getMetrics(state);
  const valuation = getValuation(state);
  return (
    (a.day !== undefined && state.day >= a.day) ||
    (a.users !== undefined && state.users + EPSILON >= a.users) ||
    (a.revenue !== undefined && metrics.dailyRevenue + EPSILON >= a.revenue) ||
    (a.valuation !== undefined && valuation + EPSILON >= a.valuation)
  );
}

/**
 * Daily funding check: create the next round offer when its milestone is near.
 * The player can also pitch early from the Funding panel at worse terms.
 */
export function evaluateFunding(state: GameState): void {
  const def = getCurrentRound(state);
  if (!def) return;
  if (getCurrentOffer(state)) return;
  if (!arrivalMet(state, def)) return;
  // M5: after an offer expires, wait a few days before re-sending it.
  const lastExpired = [...state.fundingOffers]
    .reverse()
    .find((offer) => offer.roundId === def.id && offer.expiredDay !== undefined);
  if (
    lastExpired &&
    state.day - (lastExpired.expiredDay ?? 0) < FUNDING.offerCooldownDays
  ) {
    return;
  }
  createOffer(state, def, false);
}

/** Pitch the current round early: cash × 0.8 and equity ask × 1.25. */
export function pitchFundingDraft(state: GameState): boolean {
  const def = getCurrentRound(state);
  if (!def) return false;
  if (getCurrentOffer(state)) return false;
  createOffer(state, def, true);
  state.stats.pitches += 1;
  pushNotice(state, "info", "funding.pitched", {
    equity: Math.round(
      clamp(
        def.equity * state.pendingTerms.equityMult * FUNDING.pitchEquityMult,
        0,
        FUNDING.maxEquityAsk,
      ) * 100,
    ),
  });
  return true;
}

function findOffer(state: GameState, offerId: string): FundingOffer | undefined {
  return state.fundingOffers.find((offer) => offer.id === offerId);
}

/** Accept an offer: cash in, equity dilutes, and the KPI clock starts. */
export function acceptOfferDraft(state: GameState, offerId: string): boolean {
  const offer = findOffer(state, offerId);
  if (!offer) return false;
  if (offer.status !== "pending" && offer.status !== "declined") return false;
  if (
    offer.status === "declined" &&
    offer.expiresAt !== undefined &&
    state.day >= offer.expiresAt
  ) {
    return false;
  }

  offer.status = "accepted";
  offer.expiresAt = undefined;
  state.cash = roundMoney(state.cash + offer.amount);
  state.stats.fundingRaised += offer.amount;
  state.equity = Math.max(0, Math.round((state.equity * (1 - offer.equity)) * 10000) / 10000);

  const index = FUNDING_ROUNDS.findIndex((round) => round.id === offer.roundId);
  if (index >= state.roundIndex) state.roundIndex = index + 1;

  offer.kpi.deadlineDay = state.day + offer.kpi.deadlineDays;
  offer.kpi.startValue = Math.round(getKpiValue(state, offer.kpi.kind));
  enqueueEvent(state, { type: "kpi_check", day: state.day + 1 });
  pushNotice(state, "good", "funding.accepted", { equity: Math.round(offer.equity * 100) });
  resolveInboxThread(state, "funding", offer.id);
  return true;
}

/** Park a pending offer for 10 days, then it expires. */
export function declineOfferDraft(state: GameState, offerId: string): boolean {
  const offer = findOffer(state, offerId);
  if (!offer || offer.status !== "pending") return false;
  const expiresAt = state.day + FUNDING.offerExpiryDays;
  offer.status = "declined";
  offer.expiresAt = expiresAt;
  enqueueEvent(state, { type: "funding_expire", day: expiresAt, offerId });
  pushNotice(state, "info", "funding.declined", {
    days: FUNDING.offerExpiryDays,
  });
  const thread = findOpenInboxThread(state, "funding", offer.id);
  if (thread) {
    thread.deadlineDay = expiresAt;
    thread.params = threadParamsFor(state, offer);
    addInboxMessage(state, thread.id, {
      fromKey: thread.fromKey,
      bodyKey: "inbox.funding.parked",
      params: thread.params,
    });
  }
  return true;
}

/** Expire a pending or parked offer whose deadline passed. */
export function expireOfferDraft(state: GameState, offerId: string): boolean {
  const offer = findOffer(state, offerId);
  if (!offer) return false;
  if (offer.status !== "pending" && offer.status !== "declined") return false;
  if (offer.expiresAt === undefined || state.day < offer.expiresAt) return false;
  offer.status = "expired";
  offer.expiresAt = undefined;
  offer.expiredDay = state.day;
  pushNotice(state, "warn", "funding.expired");
  sendFundingMessage(state, offer, "inbox.funding.expired");
  resolveInboxThread(state, "funding", offer.id);
  return true;
}

export type NegotiateOutcome = "improved" | "walked" | null;

/**
 * One negotiation round: +10% cash and +2% equity ask, with a 30% chance the
 * investor walks away and the offer expires.
 */
export function negotiateOfferDraft(
  state: GameState,
  offerId: string,
): NegotiateOutcome {
  const offer = findOffer(state, offerId);
  if (!offer || offer.status !== "pending" || offer.negotiated) return null;
  offer.negotiated = true;

  if (nextRandom(state) < FUNDING.negotiateWalkAwayChance) {
    offer.status = "expired";
    offer.expiresAt = undefined;
    offer.expiredDay = state.day;
    sendFundingMessage(state, offer, "inbox.funding.walked");
    resolveInboxThread(state, "funding", offer.id);
    pushNotice(state, "bad", "funding.walkedAway");
    return "walked";
  }

  offer.amount =
    Math.round((offer.amount * FUNDING.negotiateCashMult) / 1_000) * 1_000;
  offer.equity = Math.min(
    FUNDING.maxEquityAsk,
    Math.round((offer.equity + FUNDING.negotiateEquityAdd) * 1000) / 1000,
  );
  sendFundingMessage(state, offer, "inbox.funding.negotiated");
  pushNotice(state, "good", "funding.negotiated", { amount: offer.amount });
  return "improved";
}

/**
 * Daily KPI check. Hit: board trust +15 and the next round cash +25%.
 * Miss: board trust −20 and a down round (cash × 0.6, equity ask × 1.5).
 */
export function processKpiCheck(state: GameState): void {
  const offer = getActiveKpiOffer(state);
  if (!offer || offer.kpi.deadlineDay === undefined) return;
  const value = getKpiValue(state, offer.kpi.kind);

  if (value + EPSILON >= offer.kpi.target) {
    offer.kpiResult = "hit";
    offer.resolvedDay = state.day;
    state.boardTrust = clampBoardTrust(state.boardTrust + FUNDING.hitBoardTrust);
    state.pendingTerms = {
      ...state.pendingTerms,
      cashMult: Math.min(
        FUNDING.hitCashMultCap,
        state.pendingTerms.cashMult * FUNDING.hitCashMult,
      ),
    };
    state.stats.kpisHit += 1;
    pushNotice(state, "good", "funding.kpiHit", {
      trust: FUNDING.hitBoardTrust,
    });
    sendFundingMessage(state, offer, "inbox.funding.kpiHitFollowup", {
      trust: FUNDING.hitBoardTrust,
      cashMult: FUNDING.hitCashMult,
    });
    return;
  }

  if (state.day >= offer.kpi.deadlineDay) {
    offer.kpiResult = "miss";
    offer.resolvedDay = state.day;
    state.boardTrust = clampBoardTrust(state.boardTrust - FUNDING.missBoardTrust);
    state.pendingTerms = {
      cashMult: FUNDING.missCashMult,
      equityMult: FUNDING.missEquityMult,
    };
    state.stats.kpisMissed += 1;
    pushNotice(state, "bad", "funding.kpiMiss", {
      trust: FUNDING.missBoardTrust,
    });
    sendFundingMessage(state, offer, "inbox.funding.kpiMissFollowup", {
      trust: FUNDING.missBoardTrust,
      cashMult: FUNDING.missCashMult,
      equityMult: FUNDING.missEquityMult,
    });
    if (state.boardTrust + EPSILON < BOARD.coupThreshold + 10) {
      sendFundingMessage(state, offer, "inbox.board.warning", {
        trust: Math.round(state.boardTrust),
        threshold: BOARD.coupThreshold,
      });
    }
    enqueueEvent(state, { type: "board_check", day: state.day + 1 });
    return;
  }

  const daysLeft = offer.kpi.deadlineDay - state.day;
  if (daysLeft <= 5 && !offer.kpiReminderSent) {
    offer.kpiReminderSent = true;
    sendFundingMessage(state, offer, "inbox.funding.kpiReminder", { daysLeft });
  }
  enqueueEvent(state, { type: "kpi_check", day: state.day + 1 });
}

/** True when the current offer has a KPI the player must watch. */
export function hasKpiOffer(state: GameState): boolean {
  return state.fundingOffers.some((offer) => offer.status !== "expired");
}

/* -------------------------------------------------------------------------- */
/* Pure action wrappers                                                       */
/* -------------------------------------------------------------------------- */

export function pitchFunding(state: GameState): GameState {
  const s = cloneState(state);
  if (!pitchFundingDraft(s)) return state;
  syncTutorial(s);
  return s;
}

export function acceptOffer(state: GameState, offerId: string): GameState {
  const s = cloneState(state);
  if (!acceptOfferDraft(s, offerId)) return state;
  if (s.tutorial.active === "funding") completeTutorialStep(s, "funding");
  else syncTutorial(s);
  return s;
}

export function declineOffer(state: GameState, offerId: string): GameState {
  const s = cloneState(state);
  if (!declineOfferDraft(s, offerId)) return state;
  syncTutorial(s);
  return s;
}

export function negotiateOffer(state: GameState, offerId: string): GameState {
  const s = cloneState(state);
  if (!negotiateOfferDraft(s, offerId)) return state;
  syncTutorial(s);
  return s;
}
