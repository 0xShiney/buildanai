import { BOARD, ENTERPRISE, FUNDING_ROUNDS } from "../data/m4";
import { INBOX, INBOX_ADDRESS } from "../data/m5";
import { getMetrics } from "./derived";
import {
  enqueueEvent,
  pushNewsItem,
  pushNotice,
  roundMoney,
} from "./events";
import {
  emailAddress,
  findOpenInboxThread,
  pushInboxThread,
  resolveInboxThread,
} from "./inbox";
import {
  computeKpiTarget,
  getCurrentRound,
  getKpiValue,
} from "./funding";
import { EPSILON, nextRandom } from "./rng";
import { clampBoardTrust, getStageIndex, getValuation } from "./stages";
import { syncTutorial } from "./tutorial";
import type { GameState } from "./types";

export type CoupChoice = "stepAside" | "promise" | "fight";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** The coup is late game and fires at most once per save. */
export function canTriggerCoup(state: GameState): boolean {
  if (state.coupUsed) return false;
  if (state.boardTrust + EPSILON >= BOARD.coupThreshold) return false;
  return (
    getStageIndex(state.stage) >= BOARD.coupMinStageIndex ||
    state.day >= BOARD.coupMinDay
  );
}

export function pushAcquisitionThread(
  state: GameState,
  offer: NonNullable<GameState["pendingAcquisition"]>,
): void {
  if (findOpenInboxThread(state, "acquisition", offer.id)) return;
  pushInboxThread(state, {
    kind: "acquisition",
    refId: offer.id,
    address: emailAddress(state, INBOX_ADDRESS.deals),
    fromKey: "inbox.sender.acquirer",
    subjectKey: "inbox.acquisition.subject",
    signatureKey: "inbox.signature.acquirer",
    bodyKey: offer.forced
      ? "inbox.acquisition.bodyForced"
      : "inbox.acquisition.body",
    params: {
      amount: `$${Math.round(offer.amount).toLocaleString("en-US")}`,
      days: INBOX.actionableDeadlineDays,
    },
    deadlineDay: offer.expiresAt,
  });
}

/** Forced acquisition offer only: post-coup loss or a missed board promise. */
export function forceAcquisition(state: GameState): void {
  const valuation = getValuation(state);
  const amount = Math.max(
    BOARD.acquisition.minAmount,
    Math.round(
      valuation * BOARD.acquisition.forcedValuationFactor + state.cash,
    ),
  );
  const offer = {
    id: `acq-${state.nextId}`,
    amount,
    forced: true,
    expiresAt: state.day + INBOX.actionableDeadlineDays,
  };
  state.pendingAcquisition = offer;
  state.nextId += 1;
  state.lastAcquisitionDay = state.day;
  state.stats.acquisitionsOffered += 1;
  pushNotice(state, "warn", "acquisition.offer", { amount });
  pushAcquisitionThread(state, offer);
}

/** Hard KPI for the board promise: double the usual target in 60 days. */
export function getPromiseTarget(state: GameState): { kind: "users" | "revenue" | "score"; target: number } {
  const def = getCurrentRound(state) ?? FUNDING_ROUNDS[FUNDING_ROUNDS.length - 1];
  const current = getKpiValue(state, def.kpi.kind);
  const usual = computeKpiTarget(state, def);
  const target =
    def.kpi.kind === "score"
      ? Math.round(Math.max(usual, current + (def.kpi.delta ?? 10) * 2))
      : Math.round(current + (usual - current) * 2);
  return { kind: def.kpi.kind, target };
}

export function getCoupFightChance(state: GameState): number {
  const sum =
    state.hype / 100 + state.trust / 100 + state.stats.bestScore / 100;
  return clamp(
    BOARD.fightBase + BOARD.fightWeight * (sum - 1.5),
    BOARD.fightMin,
    BOARD.fightMax,
  );
}

/**
 * Daily board check: fires the coup, checks acquisition offers while
 * struggling, and re-schedules itself.
 */
export function processBoardCheck(state: GameState): void {
  const busy =
    state.pendingCoup !== null ||
    state.pendingIncident !== null ||
    Boolean(state.activeRun?.pendingDecision);

  if (!busy) {
    if (canTriggerCoup(state)) {
      state.coupUsed = true;
      state.pendingCoup = { id: `coup-${state.nextId}` };
      state.nextId += 1;
      state.stats.coups += 1;
      pushNotice(state, "bad", "board.coup");
      pushNewsItem(state, "coup");
    } else if (
      state.mode === "normal" &&
      state.ending === null &&
      state.pendingAcquisition === null &&
      state.day >= state.lastAcquisitionDay + BOARD.acquisition.cooldownDays
    ) {
      const metrics = getMetrics(state);
      if (
        Number.isFinite(metrics.runwayDays) &&
        metrics.runwayDays < BOARD.acquisition.runwayDays
      ) {
        const valuation = getValuation(state);
        const amount = Math.max(
          BOARD.acquisition.minAmount,
          Math.round(valuation * BOARD.acquisition.valuationFactor + state.cash),
        );
        const offer = {
          id: `acq-${state.nextId}`,
          amount,
          forced: false,
          expiresAt: state.day + INBOX.actionableDeadlineDays,
        };
        state.pendingAcquisition = offer;
        state.nextId += 1;
        state.lastAcquisitionDay = state.day;
        state.stats.acquisitionsOffered += 1;
        pushNotice(state, "warn", "acquisition.offer", { amount });
        pushAcquisitionThread(state, offer);
      }
    }
  }

  enqueueEvent(state, { type: "board_check", day: state.day + 1 });
}

function resolveCoupDraft(state: GameState, choice: CoupChoice): boolean {
  if (!state.pendingCoup) return false;
  state.pendingCoup = null;

  if (choice === "stepAside") {
    state.autopilotDays = BOARD.stepAsideDays;
    state.trainingShare = 50;
    pushNotice(state, "info", "board.stepAside", { days: BOARD.stepAsideDays });
  } else if (choice === "promise") {
    const promise = getPromiseTarget(state);
    state.coupPromise = {
      kind: promise.kind,
      target: promise.target,
      deadlineDay: state.day + BOARD.promiseDays,
    };
    pushNotice(state, "warn", "board.promise", { days: BOARD.promiseDays });
    enqueueEvent(state, { type: "coup_promise_check", day: state.day + 1 });
  } else {
    const won = nextRandom(state) < getCoupFightChance(state);
    if (won) {
      state.boardTrust = BOARD.fightTrust;
      pushNotice(state, "good", "board.fightWon");
    } else {
      pushNotice(state, "bad", "board.fightLost");
      forceAcquisition(state);
    }
  }
  return true;
}

/** Daily check for the board-promise hard KPI. */
export function processCoupPromiseCheck(state: GameState): void {
  const promise = state.coupPromise;
  if (!promise) return;
  const value = getKpiValue(state, promise.kind);
  if (value + EPSILON >= promise.target) {
    state.coupPromise = null;
    state.boardTrust = BOARD.promiseTrust;
    pushNotice(state, "good", "board.promiseHit");
    return;
  }
  if (state.day >= promise.deadlineDay) {
    state.coupPromise = null;
    state.boardTrust = clampBoardTrust(
      state.boardTrust - BOARD.promiseMissPenalty,
    );
    pushNotice(state, "bad", "board.promiseMiss");
    forceAcquisition(state);
    return;
  }
  enqueueEvent(state, { type: "coup_promise_check", day: state.day + 1 });
}

export function resolveCoup(state: GameState, choice: CoupChoice): GameState {
  const s = structuredClone(state);
  if (!resolveCoupDraft(s, choice)) return state;
  syncTutorial(s);
  return s;
}

function acceptAcquisitionDraft(state: GameState): boolean {
  const offer = state.pendingAcquisition;
  if (!offer) return false;
  state.pendingAcquisition = null;
  state.cash = roundMoney(state.cash + offer.amount);
  state.mode = "sandbox";
  state.ending = "safe";
  state.endingSeen = false;
  pushNotice(state, "info", "acquisition.accepted", { amount: offer.amount });
  resolveInboxThread(state, "acquisition", offer.id);
  return true;
}

function declineAcquisitionDraft(state: GameState): boolean {
  const offer = state.pendingAcquisition;
  if (!offer) return false;
  state.pendingAcquisition = null;
  state.lastAcquisitionDay = state.day;
  pushNotice(state, "info", "acquisition.refused");
  resolveInboxThread(state, "acquisition", offer.id);
  return true;
}

export function acceptAcquisition(state: GameState): GameState {
  const s = structuredClone(state);
  if (!acceptAcquisitionDraft(s)) return state;
  syncTutorial(s);
  return s;
}

export function declineAcquisition(state: GameState): GameState {
  const s = structuredClone(state);
  if (!declineAcquisitionDraft(s)) return state;
  syncTutorial(s);
  return s;
}

/**
 * Auto-pilot from stepping aside: the slider sits at 50% and no announcements
 * are allowed until the days run out. Returns true on the day control returns.
 */
export function tickAutopilot(state: GameState): boolean {
  if (state.autopilotDays <= 0) return false;
  state.trainingShare = 50;
  state.autopilotDays -= 1;
  if (state.autopilotDays === 0) {
    state.boardTrust = BOARD.stepAsideTrust;
    pushNotice(state, "good", "board.stepAsideDone");
    return true;
  }
  return false;
}

/** Enterprise desk uses the same Sales gate; exported for the coup dialog. */
export const COUP_PROMISE_DAYS = BOARD.promiseDays;
export const ENTERPRISE_PRIVATE_COMPUTE = ENTERPRISE.privateCompute;
