import { getUnrevealedModel } from "./derived";
import { isPricingUnlocked } from "./economy";
import type { FundingOffer, GameState, PanelId } from "./types";

export type BlockingModal =
  | "gameover"
  | "decision"
  | "incident"
  | "coup"
  | "reveal"
  | "goal"
  | "ending";

const PANEL_ORDER: readonly PanelId[] = [
  "hq",
  "inbox",
  "data",
  "training",
  "models",
  "pricing",
  "leaderboard",
  "staff",
  "research",
  "funding",
];

export function getPendingFundingOffer(
  state: GameState,
): FundingOffer | undefined {
  return state.fundingOffers.find((offer) => offer.status === "pending");
}

export function getDeclinedOffers(state: GameState): FundingOffer[] {
  return state.fundingOffers.filter((offer) => offer.status === "declined");
}

export function getOfferDaysLeft(state: GameState, offer: FundingOffer): number {
  if (offer.expiresAt === undefined) return 0;
  return Math.max(0, offer.expiresAt - state.day);
}

/** The single modal that pauses the game, if any. Order is the priority. */
export function getBlockingModal(state: GameState): BlockingModal | null {
  if (state.gameOver) return "gameover";
  if (state.activeRun?.pendingDecision) return "decision";
  if (state.pendingIncident) return "incident";
  if (state.pendingCoup) return "coup";
  if (getUnrevealedModel(state)) return "reveal";
  if (state.goal.reached && !state.goal.summarySeen) return "goal";
  if (state.ending !== null && !state.endingSeen) return "ending";
  return null;
}

export function isPanelUnlocked(state: GameState, panel: PanelId): boolean {
  switch (panel) {
    case "hq":
    case "inbox":
      return true;
    case "data":
      return (
        state.stats.installs > 0 || state.ownedDatasets.length > 0
      );
    case "training":
      return (
        state.ownedDatasets.length > 0 ||
        state.activeRun !== null ||
        state.lastRun !== null
      );
    case "models":
      return state.stats.totalTrained > 0 || state.models.length > 0;
    case "pricing":
      return isPricingUnlocked(state);
    case "leaderboard":
      return state.leaderboardUnlocked;
    case "staff":
      return true;
    case "research":
      return state.stats.totalTrained > 0 || state.models.length > 0 || state.research.rp > 0;
    case "funding":
      return (
        state.fundingOffers.length > 0 ||
        state.stats.fundingRaised > 0 ||
        state.stats.pitches > 0 ||
        state.day >= 5
      );
  }
}

export function getUnlockedPanels(state: GameState): PanelId[] {
  return PANEL_ORDER.filter((panel) => isPanelUnlocked(state, panel));
}

