import { ENTERPRISE } from "../data/m4";
import { INBOX, INBOX_ADDRESS } from "../data/m5";
import { enqueueEvent, pushNotice, roundMoney } from "./events";
import {
  emailAddress,
  findOpenInboxThread,
  pushInboxThread,
  resolveInboxThread,
} from "./inbox";
import { getEnterpriseValueMult } from "./research";
import { EPSILON, nextInt, nextRandom } from "./rng";
import { getLiveModel } from "./serving";
import { getStaffCount } from "./staff";
import { cloneState } from "./state";
import { completeTutorialStep, syncTutorial } from "./tutorial";
import type {
  EnterpriseContract,
  GameState,
  PendingProspect,
} from "./types";

export type ProspectChoice = "accept" | "counter" | "decline";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function getEnterpriseSalesCount(state: GameState): number {
  return getStaffCount(state, "sales");
}

/** Trust ≥ 70, two Sales staff, a live model, and a real user base. */
export function isEnterpriseEligible(state: GameState): boolean {
  return (
    state.trust + EPSILON >= ENTERPRISE.minTrust &&
    getEnterpriseSalesCount(state) >= ENTERPRISE.minSales &&
    Boolean(getLiveModel(state)) &&
    state.users + EPSILON >= ENTERPRISE.minUsers
  );
}

/** Is the Enterprise plan shown in the pricing panel? */
export function isEnterpriseUnlocked(state: GameState): boolean {
  return (
    state.trust + EPSILON >= ENTERPRISE.minTrust &&
    getEnterpriseSalesCount(state) >= ENTERPRISE.minSales
  );
}

/**
 * Prospect value from $50k to $500k, scaled by benchmark score, hype, and
 * trust. Rounded to the nearest $1k.
 */
export function getEnterpriseValue(state: GameState): number {
  const scoreNorm = clamp(state.stats.bestScore / ENTERPRISE.scoreDivisor, 0, 1);
  const hypeNorm = clamp(state.hype / ENTERPRISE.hypeDivisor, 0, 1);
  const trustNorm = clamp(
    (state.trust - ENTERPRISE.minTrust) / (100 - ENTERPRISE.minTrust),
    0,
    1,
  );
  const weighted =
    scoreNorm * ENTERPRISE.scoreWeight +
    hypeNorm * ENTERPRISE.hypeWeight +
    trustNorm * ENTERPRISE.trustWeight;
  const raw =
    (ENTERPRISE.minValue +
      (ENTERPRISE.maxValue - ENTERPRISE.minValue) * weighted) *
    getEnterpriseValueMult(state);
  return roundTo(raw, 1_000);
}

export function getActiveContracts(state: GameState): EnterpriseContract[] {
  return state.enterpriseContracts;
}

/** Dedicated compute reserved by private-deploy contracts, in compute-days. */
export function getEnterpriseReservedCompute(state: GameState): number {
  return (
    state.enterpriseContracts.filter((contract) => contract.privateDeploy)
      .length * ENTERPRISE.privateCompute
  );
}

export function getEnterpriseRevenue(state: GameState): number {
  return state.enterpriseContracts.reduce(
    (sum, contract) => sum + contract.dailyRate,
    0,
  );
}

function buildProspect(state: GameState): PendingProspect {
  const value = getEnterpriseValue(state);
  const privateValue = roundTo(value * (1 + ENTERPRISE.privateValueBonus), 1_000);
  const client =
    ENTERPRISE.clients[nextInt(state, 0, ENTERPRISE.clients.length - 1)];
  const prospect: PendingProspect = {
    id: `prospect-${state.nextId}`,
    client,
    value,
    privateValue,
    counterValue: roundTo(value * (1 + ENTERPRISE.counterPct), 1_000),
    privateCounterValue: roundTo(
      privateValue * (1 + ENTERPRISE.counterPct),
      1_000,
    ),
    day: state.day,
  };
  state.nextId += 1;
  return prospect;
}

/** Add the inbox email for a prospect. Used on creation and on migration. */
export function pushProspectThread(
  state: GameState,
  prospect: PendingProspect,
): void {
  if (findOpenInboxThread(state, "prospect", prospect.id)) return;
  pushInboxThread(state, {
    kind: "prospect",
    refId: prospect.id,
    address: emailAddress(state, INBOX_ADDRESS.contact),
    fromKey: "inbox.sender.prospect",
    subjectKey: "inbox.prospect.subject",
    signatureKey: "inbox.signature.prospect",
    bodyKey: "inbox.prospect.body",
    params: {
      client: prospect.client,
      value: `$${prospect.value.toLocaleString("en-US")}`,
      daily: `$${Math.round(prospect.value / ENTERPRISE.contractDays).toLocaleString("en-US")}`,
      privateValue: `$${prospect.privateValue.toLocaleString("en-US")}`,
      days: ENTERPRISE.contractDays,
    },
    deadlineDay: prospect.expiresAt,
  });
}

/** Daily event: send a prospect when the player qualifies. */
export function processEnterpriseCheck(state: GameState): void {
  if (
    !state.pendingProspect &&
    !state.pendingIncident &&
    !state.pendingPoach &&
    state.enterpriseContracts.length < ENTERPRISE.maxActive &&
    isEnterpriseEligible(state) &&
    state.day >= state.lastProspectDay + ENTERPRISE.prospectGapDays
  ) {
    const prospect = buildProspect(state);
    prospect.expiresAt = state.day + INBOX.actionableDeadlineDays;
    state.pendingProspect = prospect;
    state.lastProspectDay = state.day;
    pushProspectThread(state, prospect);
  }
  enqueueEvent(state, {
    type: "enterprise_check",
    day: state.day + ENTERPRISE.checkEveryDays,
  });
}

function signContract(
  state: GameState,
  client: string,
  value: number,
  privateDeploy: boolean,
): void {
  const contract: EnterpriseContract = {
    id: `contract-${state.nextId}`,
    client,
    dailyRate: roundMoney(value / ENTERPRISE.contractDays),
    daysLeft: ENTERPRISE.contractDays,
    durationDays: ENTERPRISE.contractDays,
    renewed: false,
    privateDeploy,
  };
  state.nextId += 1;
  state.enterpriseContracts.push(contract);
  state.stats.enterpriseSigned += 1;
  pushNotice(state, "good", "enterprise.signed", { client, value });
}

/**
 * Resolve the open prospect. One round of haggling: a counter either gets
 * accepted or the prospect walks away (30% chance). Private deployment adds
 * 40% to the contract value and reserves dedicated compute.
 */
export function resolveProspectDraft(
  state: GameState,
  choice: ProspectChoice,
  privateDeploy: boolean,
): boolean {
  const prospect = state.pendingProspect;
  if (!prospect) return false;

  if (choice === "accept") {
    signContract(
      state,
      prospect.client,
      privateDeploy ? prospect.privateValue : prospect.value,
      privateDeploy,
    );
  } else if (choice === "counter") {
    const walked = nextRandom(state) < ENTERPRISE.walkAwayChance;
    if (walked) {
      pushNotice(state, "warn", "enterprise.walked", {
        client: prospect.client,
        pct: Math.round(ENTERPRISE.counterPct * 100),
      });
    } else {
      signContract(
        state,
        prospect.client,
        privateDeploy ? prospect.privateCounterValue : prospect.counterValue,
        privateDeploy,
      );
    }
  } else {
    pushNotice(state, "info", "enterprise.declined", {
      client: prospect.client,
    });
  }
  state.pendingProspect = null;
  resolveInboxThread(state, "prospect", prospect.id);
  return true;
}

/** Resolve the open prospect and advance the tutorial if needed. */
export function resolveProspect(
  state: GameState,
  choice: ProspectChoice,
  privateDeploy: boolean,
): GameState {
  const s = cloneState(state);
  if (!resolveProspectDraft(s, choice, privateDeploy)) return state;
  if (s.tutorial.active === "enterprise") completeTutorialStep(s, "enterprise");
  else syncTutorial(s);
  return s;
}

/**
 * One day of contracts: low-trust churn, countdown, renewal at 80% once, then
 * the contract ends and must be renegotiated. Trust below 65 voids a renewal.
 */
export function applyEnterpriseDay(state: GameState): void {
  if (state.enterpriseContracts.length === 0) return;
  const next: EnterpriseContract[] = [];

  for (const contract of state.enterpriseContracts) {
    if (
      state.trust + EPSILON < ENTERPRISE.lowTrustTrust &&
      nextRandom(state) < ENTERPRISE.lowTrustVoidChancePerDay
    ) {
      state.stats.enterpriseEnded += 1;
      pushNotice(state, "bad", "enterprise.churned", {
        client: contract.client,
      });
      continue;
    }

    contract.daysLeft -= 1;
    if (contract.daysLeft > 0) {
      next.push(contract);
      continue;
    }

    if (!contract.renewed && state.trust + EPSILON >= ENTERPRISE.voidTrust) {
      contract.renewed = true;
      contract.daysLeft = contract.durationDays;
      contract.dailyRate = roundMoney(contract.dailyRate * ENTERPRISE.renewFactor);
      state.stats.enterpriseRenewed += 1;
      pushNotice(state, "info", "enterprise.renewed", {
        client: contract.client,
      });
      next.push(contract);
    } else {
      state.stats.enterpriseEnded += 1;
      pushNotice(
        state,
        state.trust + EPSILON < ENTERPRISE.voidTrust ? "bad" : "info",
        state.trust + EPSILON < ENTERPRISE.voidTrust
          ? "enterprise.voided"
          : "enterprise.ended",
        { client: contract.client },
      );
    }
  }

  state.enterpriseContracts = next;
}
