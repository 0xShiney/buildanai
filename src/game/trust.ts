import { FLYWHEEL, INCIDENTS, TRUST } from "../data/m3";
import { pushNotice, roundMoney } from "./events";
import { nextRandom } from "./rng";
import { getSafetyStaffCount, getStaffCount } from "./staff";
import type {
  GameState,
  IncidentType,
  ModelRecord,
  PendingIncident,
} from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clampTrust(value: number): number {
  return clamp(value, TRUST.min, TRUST.max);
}

/** churnMultiplier = 0.5 + (100 − trust) / 100, range 0.5 at 100 to 1.5 at 0. */
export function getTrustChurnMultiplier(state: GameState): number {
  return TRUST.churnBase + (TRUST.max - clampTrust(state.trust)) / TRUST.churnDivisor;
}

export function getOutageHours(state: GameState): number {
  const sre = Math.min(
    INCIDENTS.outage.sreCap,
    getStaffCount(state, "infra"),
  );
  return Math.max(
    INCIDENTS.outage.minHours,
    INCIDENTS.outage.baseHours - sre * INCIDENTS.outage.hoursReductionPerSre,
  );
}

/** Per-model daily incident chance, before the seeded roll. */
export function getIncidentChance(state: GameState, model: ModelRecord): number {
  const gap = Math.max(0, model.gap ?? 0);
  const safety = getSafetyStaffCount(state);
  const safetyCoverage = safety / INCIDENTS.safetyStaffCap;
  let chance =
    gap * INCIDENTS.gapChancePerPoint +
    (1 - safetyCoverage) * INCIDENTS.baseChance;
  // Safety staff cut incident chance by 30% each (cap 3).
  chance *= 1 - safety * INCIDENTS.safetyChanceReduction;
  if (state.forcedCollection) chance *= FLYWHEEL.forcedIncidentFactor;
  return clamp(chance, 0, 1);
}

export function pickIncidentType(state: GameState): IncidentType {
  const entries: Array<[IncidentType, number]> = [
    ["jailbreak", INCIDENTS.weights.jailbreak],
    ["hallucination", INCIDENTS.weights.hallucination],
    ["lawsuit", INCIDENTS.weights.lawsuit],
    ["outage", INCIDENTS.weights.outage],
  ];
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = nextRandom(state) * total;
  for (const [type, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return type;
  }
  return entries[0][0];
}

function buildIncident(state: GameState, type: IncidentType, model: ModelRecord): PendingIncident {
  let trustLoss = 0;
  let userLossPct = 0;
  let fine = 0;
  let hours: number | undefined;
  switch (type) {
    case "jailbreak":
      trustLoss = INCIDENTS.jailbreak.trustLoss;
      userLossPct = INCIDENTS.jailbreak.userLossPct;
      break;
    case "hallucination":
      trustLoss = INCIDENTS.hallucination.trustLoss;
      break;
    case "lawsuit":
      trustLoss = INCIDENTS.lawsuit.trustLoss;
      fine = INCIDENTS.lawsuit.fine;
      break;
    case "outage":
      hours = getOutageHours(state);
      trustLoss = hours * INCIDENTS.outage.trustLossPerHour;
      break;
  }
  return {
    id: `incident-${state.nextId}`,
    type,
    modelId: model.id,
    trustLoss,
    userLossPct,
    fine,
    hours,
  };
}

/**
 * Roll one incident check for every live model. Mutates the draft state.
 * Creates at most one pending incident per check so the dialog can resolve it.
 */
export function rollIncidents(state: GameState): void {
  if (state.pendingIncident) return;
  const liveModels = state.models.filter((model) => model.status === "live");
  for (const model of liveModels) {
    const chance = getIncidentChance(state, model);
    if (nextRandom(state) >= chance) continue;
    const type = pickIncidentType(state);
    const incident = buildIncident(state, type, model);
    state.nextId += 1;
    state.pendingIncident = incident;
    state.stats.incidents += 1;
    applyIncidentEffects(state, incident);
    pushNotice(state, "bad", "incident.triggered");
    break;
  }
}

/** Immediate impact of an incident, before the response dialog. */
export function applyIncidentEffects(state: GameState, incident: PendingIncident): void {
  state.trust = clampTrust(state.trust - incident.trustLoss);
  if (incident.userLossPct > 0) {
    state.users = Math.max(0, state.users * (1 - incident.userLossPct));
  }
  if (incident.fine > 0) {
    state.cash = roundMoney(state.cash - incident.fine);
  }
}

export type IncidentResponse = "postmortem" | "deny";

/** Daily trust drain from forced collection. Mutates the draft. */
export function applyForcedCollectionDay(state: GameState): void {
  if (!state.forcedCollection) return;
  state.trust = clampTrust(state.trust - FLYWHEEL.forcedTrustPerDay);
}


