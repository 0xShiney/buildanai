import { getCity } from "../data/cities";
import { CONTINENT_IDS, type ContinentId } from "../data/continents";
import { getGpuTier, GPU_TIER_IDS } from "../data/gpus";
import { WORLD, type WorldEventTypeId } from "../data/m4";
import { INBOX, INBOX_ADDRESS } from "../data/m5";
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
import { EPSILON, nextBetween, nextInt, nextRandom } from "./rng";
import { hasResearch } from "./research";
import { getLiveModel } from "./serving";
import { clampTrust } from "./trust";
import { syncTutorial } from "./tutorial";
import type {
  GameState,
  GpuTierId,
  HeatWave,
  Outage,
  PendingWorldEvent,
} from "./types";

const EXPORT_TIERS: readonly GpuTierId[] = ["t4", "t5"];

function homeRegionId(state: GameState): ContinentId {
  return getCity(state.company.cityId).continent;
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/* -------------------------------------------------------------------------- */
/* Active effects                                                             */
/* -------------------------------------------------------------------------- */

/** GPU price today, including the chip-shortage markup. */
export function getGpuPrice(state: GameState, tierId: GpuTierId): number {
  const tier = getGpuTier(tierId);
  const mult =
    state.world.chipShortageDays > 0
      ? (WORLD.chipShortage.priceMult ?? 1.5)
      : 1;
  return Math.round(tier.price * mult);
}

/** True while export controls block T4/T5 in the player's HQ region. */
export function isGpuExportBlocked(state: GameState, tierId: GpuTierId): boolean {
  if (state.world.exportControlsDays <= 0) return false;
  if (!EXPORT_TIERS.includes(tierId)) return false;
  return state.world.exportRegions.includes(homeRegionId(state));
}

/** T5 needs Custom Silicon research (which needs an active PPA); T4/T5 can be blocked by export controls. */
export function canBuyGpuTier(state: GameState, tierId: GpuTierId): boolean {
  if (!GPU_TIER_IDS.includes(tierId)) return false;
  const tier = getGpuTier(tierId);
  if (tier.requiresPpa && !hasResearch(state, "customSilicon")) return false;
  if (isGpuExportBlocked(state, tierId)) return false;
  return true;
}

/** Extra ambient temperature in a region from active heat waves. */
export function getRegionAmbientBonus(
  state: GameState,
  regionId: string,
): number {
  let bonus = 0;
  for (const wave of state.world.heatWaves) {
    if (wave.daysLeft > 0 && wave.regions.includes(regionId as ContinentId)) {
      bonus += wave.bonusC;
    }
  }
  return bonus;
}

export function isDcOffline(state: GameState, dcId: string): boolean {
  return state.world.outages.some((o) => o.dcId === dcId && o.daysLeft > 0);
}

export function isHqOffline(state: GameState): boolean {
  return isDcOffline(state, "hq");
}

/* -------------------------------------------------------------------------- */
/* Daily tick                                                                 */
/* -------------------------------------------------------------------------- */

/** Count down active world effects and expire them with a notice. */
export function tickWorldDay(state: GameState): void {
  const w = state.world;

  if (w.chipShortageDays > 0) {
    w.chipShortageDays -= 1;
    if (w.chipShortageDays === 0) pushNotice(state, "info", "world.chipOver");
  }
  if (w.exportControlsDays > 0) {
    w.exportControlsDays -= 1;
    if (w.exportControlsDays === 0) {
      w.exportRegions = [];
      pushNotice(state, "info", "world.exportOver");
    }
  }
  for (const wave of w.heatWaves) wave.daysLeft -= 1;
  if (w.heatWaves.some((wave) => wave.daysLeft === 0)) {
    pushNotice(state, "info", "world.heatWaveOver");
  }
  w.heatWaves = w.heatWaves.filter((wave) => wave.daysLeft > 0);

  for (const outage of w.outages) outage.daysLeft -= 1;
  w.outages = w.outages.filter((outage) => outage.daysLeft > 0);

  if (w.freeGrowthHaltDays > 0) w.freeGrowthHaltDays -= 1;
}

/* -------------------------------------------------------------------------- */
/* Event scheduling and firing                                                */
/* -------------------------------------------------------------------------- */

function hasLiveWebModel(state: GameState): boolean {
  const live = getLiveModel(state);
  return Boolean(live && live.datasetId === "web");
}

function isEventEligible(state: GameState, type: WorldEventTypeId): boolean {
  switch (type) {
    case "chipShortage":
      return state.world.chipShortageDays <= 0;
    case "exportControls":
      return state.world.exportControlsDays <= 0;
    case "heatWave":
      return state.world.heatWaves.length < WORLD.maxHeatWaves;
    case "dataLawsuit":
      return hasLiveWebModel(state);
    case "gridOutage":
      return true;
  }
}

function pickWorldEventType(state: GameState): WorldEventTypeId | null {
  const weights = WORLD.weights[state.stage] ?? WORLD.weights.garage;
  const entries = (Object.keys(weights) as WorldEventTypeId[])
    .filter((type) => isEventEligible(state, type))
    .map((type) => [type, weights[type]] as const)
    .filter(([, weight]) => weight > 0);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (total <= 0) return null;
  let roll = nextRandom(state) * total;
  for (const [type, weight] of entries) {
    roll -= weight;
    if (roll < 0) return type;
  }
  return entries[0][0];
}

function randomOtherRegion(state: GameState, home: ContinentId): ContinentId {
  const others = CONTINENT_IDS.filter((id) => id !== home);
  return others[nextInt(state, 0, others.length - 1)];
}

function affectedRegions(state: GameState, count: number): ContinentId[] {
  const regions: ContinentId[] = [homeRegionId(state)];
  while (regions.length < count) {
    const candidate = randomOtherRegion(state, homeRegionId(state));
    if (!regions.includes(candidate)) regions.push(candidate);
  }
  return regions;
}

function pushWorldNews(
  state: GameState,
  type: WorldEventTypeId,
  params: Record<string, string | number>,
  regionId?: ContinentId,
): void {
  pushNewsItem(state, type, params, { regionId });
}

function applyWorldEvent(state: GameState, type: WorldEventTypeId): void {
  const id = `we-${state.nextId}`;
  state.nextId += 1;
  let event: PendingWorldEvent;

  switch (type) {
    case "chipShortage": {
      const days = nextInt(state, WORLD.chipShortage.minDays, WORLD.chipShortage.maxDays);
      const priceMult = WORLD.chipShortage.priceMult;
      state.world.chipShortageDays = days;
      event = { id, type, days, priceMult };
      pushNotice(state, "warn", "world.chipShortage", {
        days,
        pct: Math.round((priceMult - 1) * 100),
      });
      pushWorldNews(state, type, { days });
      break;
    }
    case "exportControls": {
      const days = WORLD.exportControls.days;
      const regions = affectedRegions(state, 2);
      state.world.exportControlsDays = days;
      state.world.exportRegions = regions;
      event = { id, type, days, regions };
      pushNotice(state, "warn", "world.exportControls", {
        region: regions[0],
        days,
      });
      pushWorldNews(state, type, { days }, regions[0]);
      break;
    }
    case "heatWave": {
      const days = nextInt(state, WORLD.heatWave.minDays, WORLD.heatWave.maxDays);
      const bonusC = WORLD.heatWave.bonusC;
      const regions = affectedRegions(state, WORLD.heatWave.regionCount);
      const wave: HeatWave = { id, regions, daysLeft: days, bonusC };
      state.world.heatWaves.push(wave);
      event = { id, type, days, regions, bonusC };
      pushNotice(state, "warn", "world.heatWave", { days, bonusC });
      pushWorldNews(state, type, { days, bonusC }, regions[0]);
      break;
    }
    case "dataLawsuit": {
      const live = getLiveModel(state);
      const fine = roundTo(
        nextInt(state, WORLD.dataLawsuit.fineMin, WORLD.dataLawsuit.fineMax),
        1_000,
      );
      state.trust = clampTrust(state.trust - WORLD.dataLawsuit.trustLoss);
      event = { id, type, fine, modelId: live?.id };
      pushNotice(state, "bad", "world.dataLawsuit", {
        fine,
        trust: WORLD.dataLawsuit.trustLoss,
      });
      pushWorldNews(state, type, { fine });
      break;
    }
    case "gridOutage": {
      const days = nextInt(state, WORLD.gridOutage.minDays, WORLD.gridOutage.maxDays);
      const dcs = state.regions
        .filter((region) => region.dataCenter !== null)
        .map((region) => region.id);
      const options = ["hq", ...dcs];
      const dcId = options[nextInt(state, 0, options.length - 1)];
      event = { id, type, days, dcId };
      pushNotice(state, "warn", "world.gridOutage", {
        days,
        region: dcId === "hq" ? homeRegionId(state) : dcId,
      });
      pushWorldNews(
        state,
        type,
        { days, dc: dcId },
        dcId === "hq" ? homeRegionId(state) : (dcId as ContinentId),
      );
      break;
    }
  }

  event.expiresAt = event.expiresAt ?? state.day + INBOX.actionableDeadlineDays;
  state.world.pendingEvent = event;
  state.stats.worldEvents += 1;
  pushWorldEventThread(state, event);
}

/** Add the inbox email for a world event. Used on fire and on migration. */
export function pushWorldEventThread(
  state: GameState,
  event: PendingWorldEvent,
): void {
  if (findOpenInboxThread(state, "worldEvent", event.id)) return;
  const home = homeRegionId(state);
  const regionId = event.dcId && event.dcId !== "hq" ? event.dcId : (event.regions?.[0] ?? home);
  const mailParams: Record<string, string | number> = {
    days: event.days ?? 0,
    pct: Math.round((WORLD.chipShortage.priceMult - 1) * 100),
    price: `$${getGpuPrice(state, "t2").toLocaleString("en-US")}`,
    bonus: event.bonusC ?? WORLD.heatWave.bonusC,
    fine: `$${Math.round(event.fine ?? 0).toLocaleString("en-US")}`,
    trust: WORLD.dataLawsuit.trustLoss,
    regionKey: `continent.${regionId}`,
  };
  pushInboxThread(state, {
    kind: "worldEvent",
    refId: event.id,
    address: emailAddress(state, INBOX_ADDRESS.press),
    fromKey: "inbox.sender.world",
    subjectKey: `inbox.world.${event.type}.subject`,
    signatureKey: "inbox.signature.world",
    bodyKey: `inbox.world.${event.type}.body`,
    params: mailParams,
    deadlineDay: event.expiresAt,
  });
}

function scheduleNextWorldEvent(state: GameState): void {
  enqueueEvent(state, {
    type: "world_event",
    day: state.day + nextInt(state, WORLD.minIntervalDays, WORLD.maxIntervalDays),
  });
}

/** Event-queue handler for `world_event`. Fires one event and re-schedules. */
export function processWorldEvent(state: GameState): void {
  if (!state.world.pendingEvent && state.day >= WORLD.firstDay) {
    const type = pickWorldEventType(state);
    if (type) applyWorldEvent(state, type);
  }
  scheduleNextWorldEvent(state);
}

/* -------------------------------------------------------------------------- */
/* Player response                                                            */
/* -------------------------------------------------------------------------- */

export type WorldEventChoice =
  | "stockUp"
  | "rideOut"
  | "throttle"
  | "settle"
  | "fight"
  | "sacrificeFree"
  | "sacrificeApi";

function throttleAffected(state: GameState, regions: ContinentId[]): boolean {
  const home = homeRegionId(state);
  if (regions.includes(home)) {
    const gpu = state.rack.gpus.find((item) => item.enabled);
    if (gpu) {
      gpu.enabled = false;
      return true;
    }
  }
  for (const regionId of regions) {
    const region = state.regions.find((item) => item.id === regionId);
    const gpu = region?.dataCenter?.rack.gpus.find((item) => item.enabled);
    if (gpu) {
      gpu.enabled = false;
      return true;
    }
  }
  return false;
}

function startOutage(state: GameState, dcId: string, days: number): void {
  const outage: Outage = {
    id: `outage-${state.nextId}`,
    dcId,
    daysLeft: days,
  };
  state.nextId += 1;
  state.world.outages.push(outage);
}

function resolveWorldEventDraft(
  state: GameState,
  choice: WorldEventChoice,
): boolean {
  const event = state.world.pendingEvent;
  if (!event) return false;
  state.world.pendingEvent = null;

  switch (event.type) {
    case "chipShortage": {
      if (choice === "stockUp") {
        const price = getGpuPrice(state, "t2");
        if (state.cash + EPSILON >= price) {
          state.cash = roundMoney(state.cash - price);
          state.rack.inventory.push("t2");
          pushNotice(state, "info", "world.stockUp", { price });
        }
      }
      break;
    }
    case "exportControls": {
      // Acknowledged. The HQ panel shows which chips are blocked until expiry.
      break;
    }
    case "heatWave": {
      if (choice === "throttle") {
        if (throttleAffected(state, event.regions ?? [])) {
          pushNotice(state, "info", "world.throttled");
        }
      }
      break;
    }
    case "dataLawsuit": {
      const fine = event.fine ?? 0;
      if (choice === "settle") {
        state.cash = roundMoney(state.cash - fine);
        pushNotice(state, "info", "world.lawsuitSettled", { fine });
      } else if (choice === "fight") {
        const won = nextRandom(state) < WORLD.dataLawsuit.fightWinChance;
        if (won) {
          state.trust = clampTrust(state.trust + WORLD.dataLawsuit.fightWinTrust);
          pushNotice(state, "good", "world.lawsuitWon", {
            trust: WORLD.dataLawsuit.fightWinTrust,
          });
        } else {
          state.cash = roundMoney(state.cash - fine);
          pushNotice(state, "bad", "world.lawsuitLost", { fine });
        }
      }
      break;
    }
    case "gridOutage": {
      const days = event.days ?? 1;
      startOutage(state, event.dcId ?? "hq", days);
      if (choice === "sacrificeFree") {
        state.world.freeGrowthHaltDays = Math.max(state.world.freeGrowthHaltDays, days);
      } else if (choice === "sacrificeApi") {
        state.plans.apiCustomers = Math.max(
          0,
          state.plans.apiCustomers * (1 - WORLD.gridOutage.apiChurn),
        );
      }
      break;
    }
  }
  resolveInboxThread(state, "worldEvent", event.id);
  return true;
}

export function respondWorldEvent(
  state: GameState,
  choice: WorldEventChoice,
): GameState {
  const s = structuredClone(state);
  if (!resolveWorldEventDraft(s, choice)) return state;
  syncTutorial(s);
  return s;
}

/** Purchase one T2 at the shortage price if the player can afford it. */
export function getStockUpPrice(state: GameState): number {
  return getGpuPrice(state, "t2");
}

/** Used by the UI to show how many days an effect has left. */
export function getWorldEffectDays(state: GameState): {
  chipShortage: number;
  exportControls: number;
  heatWave: number;
  outage: number;
} {
  const w = state.world;
  return {
    chipShortage: w.chipShortageDays,
    exportControls: w.exportControlsDays,
    heatWave: w.heatWaves.reduce((max, wave) => Math.max(max, wave.daysLeft), 0),
    outage: w.outages.reduce((max, outage) => Math.max(max, outage.daysLeft), 0),
  };
}

export { nextBetween };
