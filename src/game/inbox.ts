import { getCompetitor } from "../data/competitors";
import {
  getOpportunityDef,
  INBOX,
  INBOX_ADDRESS,
  OPPORTUNITIES,
  type OpportunityKind,
} from "../data/m5";
import { enqueueEvent, pushNotice, roundMoney } from "./events";
import { addHype } from "./hype";
import { getMetrics } from "./derived";
import { nextInt, nextRandom, EPSILON } from "./rng";
import { clampTrust } from "./trust";
import type {
  GameState,
  InboxMessage,
  InboxThread,
  InboxThreadKind,
} from "./types";

const ACTIONABLE_KINDS: readonly InboxThreadKind[] = [
  "funding",
  "prospect",
  "poach",
  "worldEvent",
  "acquisition",
  "opportunity",
];

export function isActionableKind(kind: InboxThreadKind): boolean {
  return ACTIONABLE_KINDS.includes(kind);
}

/** Full email address for a local part, for example contact@saint.ai. */
export function emailAddress(state: GameState, local: string): string {
  return `${local}@${state.company.domain}`;
}

export interface NewThreadInput {
  kind: InboxThreadKind;
  refId?: string;
  address: string;
  fromKey: string;
  subjectKey: string;
  signatureKey: string;
  bodyKey: string;
  params?: Record<string, string | number>;
  deadlineDay?: number;
}

/** Queue a thread. A 4th open actionable waits behind the badge, never lost. */
export function pushInboxThread(
  state: GameState,
  input: NewThreadInput,
): InboxThread {
  const day = state.day;
  const params = input.params ?? {};
  const thread: InboxThread = {
    id: `mail-${state.nextInboxId}`,
    kind: input.kind,
    refId: input.refId,
    address: input.address,
    fromKey: input.fromKey,
    subjectKey: input.subjectKey,
    signatureKey: input.signatureKey,
    params,
    messages: [
      {
        day,
        fromKey: input.fromKey,
        bodyKey: input.bodyKey,
        params,
      },
    ],
    day,
    deadlineDay: input.deadlineDay,
    read: false,
    status: "open",
    queued: false,
  };
  state.nextInboxId += 1;

  if (isActionableKind(input.kind)) {
    const visibleOpen = state.inbox.filter(
      (item) =>
        item.status === "open" &&
        isActionableKind(item.kind) &&
        !item.queued,
    ).length;
    thread.queued = visibleOpen >= INBOX.maxUnreadActionable;
  }

  state.inbox.push(thread);
  if (state.inbox.length > INBOX.maxThreads) {
    const resolvedIndex = state.inbox.findIndex(
      (item) => item.status === "resolved",
    );
    if (resolvedIndex >= 0) state.inbox.splice(resolvedIndex, 1);
    else state.inbox.shift();
  }
  return thread;
}

export function addInboxMessage(
  state: GameState,
  threadId: string,
  message: Omit<InboxMessage, "day"> & { day?: number },
): void {
  const thread = state.inbox.find((item) => item.id === threadId);
  if (!thread) return;
  thread.messages.push({
    day: message.day ?? state.day,
    fromKey: message.fromKey,
    bodyKey: message.bodyKey,
    params: message.params,
  });
  if (thread.messages.length > INBOX.maxMessagesPerThread) {
    thread.messages.splice(0, thread.messages.length - INBOX.maxMessagesPerThread);
  }
}

/** Unhide queued actionables once a visible slot frees up (oldest first). */
export function promoteQueuedThreads(state: GameState): void {
  let visible = state.inbox.filter(
    (item) =>
      item.status === "open" && isActionableKind(item.kind) && !item.queued,
  ).length;
  for (const thread of state.inbox) {
    if (visible >= INBOX.maxUnreadActionable) break;
    if (thread.status === "open" && isActionableKind(thread.kind) && thread.queued) {
      thread.queued = false;
      visible += 1;
    }
  }
}

export function findOpenInboxThread(
  state: GameState,
  kind: InboxThreadKind,
  refId?: string,
): InboxThread | undefined {
  for (let index = state.inbox.length - 1; index >= 0; index -= 1) {
    const thread = state.inbox[index];
    if (thread.kind !== kind || thread.status !== "open") continue;
    if (refId !== undefined && thread.refId !== refId) continue;
    return thread;
  }
  return undefined;
}

/** Mark the newest matching open thread resolved and archive it. */
export function resolveInboxThread(
  state: GameState,
  kind: InboxThreadKind,
  refId?: string,
): InboxThread | undefined {
  const thread = findOpenInboxThread(state, kind, refId);
  if (thread) {
    thread.status = "resolved";
    thread.queued = false;
    thread.read = true;
  }
  promoteQueuedThreads(state);
  return thread;
}

/** Mark a thread read. Returns true when the draft state changed. */
export function markThreadReadDraft(state: GameState, threadId: string): boolean {
  const thread = state.inbox.find((item) => item.id === threadId);
  if (!thread || thread.read) return false;
  thread.read = true;
  return true;
}

/** A thread is listed unless it is a queued actionable waiting for a slot. */
export function isThreadVisible(thread: InboxThread): boolean {
  return !(isActionableKind(thread.kind) && thread.queued);
}

/** Newest first. */
export function getInboxThreads(state: GameState): InboxThread[] {
  return [...state.inbox].filter(isThreadVisible).reverse();
}

/** Days left before an open actionable expires, or null when it has none. */
export function getInboxThreadDeadlineDays(
  state: GameState,
  thread: InboxThread,
): number | null {
  if (thread.status !== "open" || thread.deadlineDay === undefined) return null;
  return Math.max(0, thread.deadlineDay - state.day);
}

/** Badge: unread open threads, queued actionables excluded. */
export function getUnreadInboxCount(state: GameState): number {
  return state.inbox.filter(
    (item) => item.status === "open" && !item.read && isThreadVisible(item),
  ).length;
}

export function getUnreadActionableCount(state: GameState): number {
  return state.inbox.filter(
    (item) =>
      item.status === "open" &&
      !item.read &&
      isActionableKind(item.kind) &&
      !item.queued,
  ).length;
}

/** Daily check: expire pending actionables whose deadline passed. */
export function processInboxCheck(state: GameState): void {
  const day = state.day;

  const world = state.world.pendingEvent;
  if (world && world.expiresAt !== undefined && day >= world.expiresAt) {
    state.world.pendingEvent = null;
    resolveInboxThread(state, "worldEvent", world.id);
  }

  const prospect = state.pendingProspect;
  if (prospect && prospect.expiresAt !== undefined && day >= prospect.expiresAt) {
    state.pendingProspect = null;
    resolveInboxThread(state, "prospect", prospect.id);
  }

  const poach = state.pendingPoach;
  if (poach && poach.expiresAt !== undefined && day >= poach.expiresAt) {
    state.pendingPoach = null;
    resolveInboxThread(state, "poach", poach.id);
  }

  const acquisition = state.pendingAcquisition;
  if (
    acquisition &&
    acquisition.expiresAt !== undefined &&
    day >= acquisition.expiresAt
  ) {
    state.pendingAcquisition = null;
    resolveInboxThread(state, "acquisition", acquisition.id);
  }

  const opportunity = state.opportunity.active;
  if (opportunity) {
    const thread = findOpenInboxThread(state, "opportunity", opportunity);
    if (thread?.deadlineDay !== undefined && day >= thread.deadlineDay) {
      state.opportunity.active = null;
      resolveInboxThread(state, "opportunity", opportunity);
      pushNotice(state, "info", "opportunity.expired");
    }
  }

  enqueueEvent(state, { type: "inbox_check", day: day + 1 });
}

/** Daily check: one opportunity email at a time, at least 15 days apart. */
export function processOpportunityCheck(state: GameState): void {
  if (
    state.opportunity.active === null &&
    state.day >= state.opportunity.lastDay + INBOX.opportunityGapDays &&
    state.users + EPSILON >= INBOX.opportunityMinUsers &&
    state.gameOver === false
  ) {
    const def = OPPORTUNITIES[nextInt(state, 0, OPPORTUNITIES.length - 1)];
    state.opportunity.active = def.id;
    state.opportunity.lastDay = state.day;
    pushInboxThread(state, {
      kind: "opportunity",
      refId: def.id,
      address: emailAddress(state, INBOX_ADDRESS.deals),
      fromKey: `inbox.opportunity.${def.id}.from`,
      subjectKey: `inbox.opportunity.${def.id}.subject`,
      signatureKey: "inbox.signature.opportunity",
      bodyKey: `inbox.opportunity.${def.id}.body`,
      deadlineDay: state.day + def.deadlineDays,
    });
  }
  enqueueEvent(state, { type: "opportunity_check", day: state.day + 1 });
}

/** Accept or decline the open opportunity email. Mutates the draft. */
export function respondOpportunityDraft(
  state: GameState,
  accept: boolean,
): boolean {
  const kind = state.opportunity.active;
  if (!kind) return false;
  const def = getOpportunityDef(kind);
  const thread = findOpenInboxThread(state, "opportunity", kind);

  if (accept) {
    if (def.cost !== undefined && state.cash + EPSILON < def.cost) return false;
    if (def.cost !== undefined) {
      state.cash = roundMoney(state.cash - def.cost);
    }
    if (kind === "university") {
      state.research.universityDays += def.rpDays ?? 0;
    } else if (kind === "interview") {
      addHype(state, def.hype ?? 0);
      const mangled = nextRandom(state) < (def.mangledChance ?? 0);
      if (mangled) {
        state.trust = clampTrust(state.trust - (def.mangledTrust ?? 0));
      }
    } else if (kind === "conference") {
      addHype(state, def.hype ?? 0);
      state.lastDemoDay = state.day;
    }
    pushNotice(state, "good", "opportunity.accepted");
  } else {
    pushNotice(state, "info", "opportunity.declined");
  }

  state.opportunity.active = null;
  if (thread) {
    thread.status = "resolved";
    thread.queued = false;
    thread.read = true;
  }
  promoteQueuedThreads(state);
  return true;
}

function usd(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function num(value: number, decimals = 0): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Monthly digest plus 1–2 fan or hate emails once the user base is big. */
export function processMonthlyInbox(state: GameState): void {
  if (state.day <= 0 || state.day % INBOX.digestEveryDays !== 0) return;
  const metrics = getMetrics(state);
  const topRival = [...state.competitors].sort((a, b) => b.score - a.score)[0];
  const rivalName = topRival
    ? (getCompetitor(topRival.id)?.name ?? topRival.id)
    : "Rival";

  pushInboxThread(state, {
    kind: "digest",
    address: emailAddress(state, INBOX_ADDRESS.digest),
    fromKey: "inbox.sender.digest",
    subjectKey: "inbox.digest.subject",
    signatureKey: "inbox.signature.digest",
    bodyKey: "inbox.digest.body",
    params: {
      users: num(Math.floor(state.users)),
      revenue: usd(metrics.dailyRevenue),
      cash: usd(state.cash),
      incidents: state.stats.incidents,
      score: num(state.stats.bestScore, 1),
      rival: rivalName,
      rivalScore: num(topRival?.score ?? 0, 1),
    },
  });

  if (state.users <= INBOX.fanMailMinUsers) return;
  const count = 1 + (nextRandom(state) < 0.5 ? 1 : 0);
  for (let index = 0; index < count; index += 1) {
    let tone = "neutral";
    if (state.disappointment.daysLeft > 0 || state.trust < 40) tone = "angry";
    else if (state.trust >= 65) tone = "thanks";
    else if (state.hype >= 60) tone = "excited";
    pushInboxThread(state, {
      kind: "fan",
      address: emailAddress(state, INBOX_ADDRESS.hello),
      fromKey: "inbox.sender.fan",
      subjectKey: `inbox.fan.${tone}.subject`,
      signatureKey: "inbox.signature.fan",
      bodyKey: `inbox.fan.${tone}.body`,
      params: { users: num(Math.floor(state.users)) },
    });
  }
}

export type { OpportunityKind };
