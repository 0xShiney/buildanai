import { BALANCE } from "../data/balance";
import { COMPETITORS, getCompetitor } from "../data/competitors";
import { EPSILON, nextBetween } from "./rng";
import { getPlayerScore } from "./serving";
import type { CompetitorScore, GameState } from "./types";

export function createCompetitorScores(): CompetitorScore[] {
  return COMPETITORS.map((competitor) => ({
    id: competitor.id,
    score: competitor.baseScore,
  }));
}

export interface LeaderboardRow {
  id: string;
  name: string;
  score: number;
  isPlayer: boolean;
  rank: number;
}

export interface Leaderboard {
  rows: LeaderboardRow[];
  playerScore: number;
  playerRank: number;
}

export function getPlayerRankForScore(state: GameState, score: number): number {
  if (score <= 0) return state.competitors.length + 1;
  return 1 + state.competitors.filter((c) => c.score > score + EPSILON).length;
}

/** All rival labs plus the player, sorted by score. Ties put the player first. */
export function getLeaderboard(
  state: GameState,
  playerScoreOverride = 0,
): Leaderboard {
  const playerScore = getPlayerScore(state, playerScoreOverride);
  const entries = state.competitors.map((competitor) => ({
    id: competitor.id,
    name: getCompetitor(competitor.id)?.name ?? competitor.id,
    score: competitor.score,
    isPlayer: false,
  }));
  entries.push({
    id: "player",
    name: state.company.name,
    score: playerScore,
    isPlayer: true,
  });
  entries.sort(
    (a, b) =>
      b.score - a.score ||
      Number(b.isPlayer) - Number(a.isPlayer) ||
      a.name.localeCompare(b.name),
  );
  const rows = entries.map((entry, index) => ({
    ...entry,
    rank: index + 1,
  }));
  const playerRank = rows.find((row) => row.isPlayer)?.rank ?? rows.length;
  return { rows, playerScore, playerRank };
}

/** Seeded slow drift: ±2 per week, clamped to 0–100. Mutates the draft. */
export function driftCompetitors(state: GameState): void {
  const swing = BALANCE.leaderboard.driftPerWeek;
  for (const competitor of state.competitors) {
    const delta = nextBetween(state, -swing, swing);
    competitor.score =
      Math.round(Math.max(0, Math.min(100, competitor.score + delta)) * 10) / 10;
  }
}
