import { describe, expect, it } from "vitest";
import { BALANCE } from "../../data/balance";
import { COMPETITORS, getCompetitor } from "../../data/competitors";
import { getModelTier } from "../../data/models";
import {
  acquireDataset,
  createNewGameState,
  driftCompetitors,
  getLeaderboard,
  getPlayerRankForScore,
  getPlayerScore,
  getUnlockedPanels,
  installGpu,
  isPanelUnlocked,
  startTraining,
  tick,
  type GameState,
} from "../index";
import {
  addModel,
  fork,
  makeGame,
  makeModelRecord,
  withBasicTutorialDone,
} from "./testUtils";

function boardState(): GameState {
  return withBasicTutorialDone(makeGame(41));
}

function addRevealed(state: GameState, score: number): GameState {
  return addModel(
    state,
    makeModelRecord(state, "small", "mini", { score, revealed: true }),
  );
}

describe("leaderboard", () => {
  it("starts with the seven parody labs from competitors.ts", () => {
    const s = makeGame(41);
    expect(s.competitors).toHaveLength(COMPETITORS.length);
    expect(s.competitors).toHaveLength(7);
    expect(s.competitors.map((c) => c.id)).toEqual(COMPETITORS.map((c) => c.id));
    expect(getCompetitor("closedai")?.name).toBe("ClosedAI");
    expect(s.competitors.map((c) => c.score)).toEqual(
      COMPETITORS.map((c) => c.baseScore),
    );
  });

  it("ranks rivals and the player by score, with the player winning ties", () => {
    const s = boardState();
    const empty = getLeaderboard(s);
    expect(empty.rows).toHaveLength(8);
    expect(empty.playerScore).toBe(0);
    expect(empty.playerRank).toBe(8);
    expect(empty.rows.at(-1)?.isPlayer).toBe(true);
    for (let i = 1; i < empty.rows.length; i += 1) {
      expect(empty.rows[i - 1].score).toBeGreaterThanOrEqual(empty.rows[i].score);
      expect(empty.rows[i].rank).toBe(i + 1);
    }

    // Score 60 beats everyone: rank 1.
    const top = getLeaderboard(s, 60);
    expect(top.playerRank).toBe(1);
    expect(top.rows[0].isPlayer).toBe(true);
    expect(top.rows[0].name).toBe(s.company.name);

    // Score 46 ties DeepSeas (46): the player goes first, rank 3.
    const tie = getLeaderboard(s, 46);
    expect(tie.playerRank).toBe(3);
    expect(tie.rows[2].isPlayer).toBe(true);
    expect(tie.rows[3].id).toBe("deepseas");

    // Score 47 is alone in third.
    expect(getLeaderboard(s, 47).playerRank).toBe(3);
    // Score 30 sits above only Qwencode (33)? No: 30 is below all seven.
    expect(getLeaderboard(s, 30).playerRank).toBe(8);
    // Score 34 beats Qwencode (33): rank 7.
    expect(getLeaderboard(s, 34).playerRank).toBe(7);
  });

  it("derives the player score from the best revealed model, including the new release", () => {
    const s = addRevealed(boardState(), 30);
    const s2 = addModel(
      s,
      makeModelRecord(s, "nano", "mini", { score: 45, revealed: true }),
    );
    const s3 = addModel(
      s2,
      makeModelRecord(s2, "small", "trained", { score: 70, revealed: false }),
    );
    expect(getPlayerScore(s)).toBe(30);
    expect(getPlayerScore(s2)).toBe(45);
    expect(getPlayerScore(s3)).toBe(45);
    expect(getPlayerRankForScore(s, 0)).toBe(8);
    expect(getPlayerRankForScore(s, 60)).toBe(1);
  });

  it("drifts rival scores deterministically, by at most ±2 per week, clamped 0-100", () => {
    const a = boardState();
    const b = boardState();
    driftCompetitors(a);
    driftCompetitors(b);
    expect(a.competitors).toEqual(b.competitors);
    a.competitors.forEach((competitor, index) => {
      const base = COMPETITORS[index].baseScore;
      expect(Math.abs(competitor.score - base)).toBeLessThanOrEqual(2);
      expect(Math.round(competitor.score * 10) / 10).toBe(competitor.score);
    });

    // Different seeds can drift differently, and the drift is not zero forever.
    const c = withBasicTutorialDone(makeGame(999));
    let moved = false;
    for (let i = 0; i < 5; i += 1) {
      const before = c.competitors.map((x) => x.score);
      driftCompetitors(c);
      if (c.competitors.some((x, j) => x.score !== before[j])) moved = true;
    }
    expect(moved).toBe(true);

    // Clamp at both ends.
    const edge = fork(a);
    edge.competitors[0].score = 100;
    edge.competitors[1].score = 0;
    for (let i = 0; i < 200; i += 1) {
      driftCompetitors(edge);
      for (const competitor of edge.competitors) {
        expect(competitor.score).toBeGreaterThanOrEqual(0);
        expect(competitor.score).toBeLessThanOrEqual(100);
      }
    }
  });

  it("unlocks on the competitor release event at day 5 and shows a notice", () => {
    let s = boardState();
    expect(s.leaderboardUnlocked).toBe(false);
    expect(isPanelUnlocked(s, "leaderboard")).toBe(false);
    expect(getUnlockedPanels(s)).not.toContain("leaderboard");

    for (let i = 0; i < 4; i += 1) s = tick(s);
    expect(s.day).toBe(4);
    expect(s.leaderboardUnlocked).toBe(false);

    s = tick(s);
    expect(s.day).toBe(5);
    expect(s.leaderboardUnlocked).toBe(true);
    expect(isPanelUnlocked(s, "leaderboard")).toBe(true);
    expect(getUnlockedPanels(s)).toContain("leaderboard");
    expect(s.notices.some((notice) => notice.key === "leaderboard.unlocked")).toBe(
      true,
    );

    // Drift events run every 7 days after unlock.
    const beforeDrift = s.competitors.map((c) => c.score);
    for (let i = 0; i < 7; i += 1) s = tick(s);
    expect(s.day).toBe(12);
    expect(s.events.some((event) => event.type === "competitor_drift")).toBe(
      true,
    );
    // Drift may or may not change every score, but all stay in range.
    s.competitors.forEach((competitor, index) => {
      expect(Math.abs(competitor.score - beforeDrift[index])).toBeLessThanOrEqual(
        2 * 3,
      );
    });
  });

  it("unlocks on the first Frontier-tier eval (score ≥ 40) even before day 5", () => {
    const created = createNewGameState({
      name: "Frontier Labs",
      logo: { shape: "hexagon", icon: "cpu", color: "#A3E635" },
      cityId: "jakarta",
      seed: 77,
    });
    let s = withBasicTutorialDone(created);
    s.cash = 100_000;
    s.rack.inventory = ["t1"];
    s = installGpu(s);
    s = acquireDataset(s, "web");
    s = startTraining(s, "nano", "web");
    // Jump the run close to the finish line with a score-boosting modifier so
    // the final score clears the Frontier bar (40). At 100k parameters the
    // score multiplier is 0.8, so the modifier is higher than before M5.
    const run = s.activeRun!;
    run.scoreModifier = 40;
    run.decisionThresholds = [];
    run.decisionKinds = [];
    run.decisionsTriggered = 0;
    run.workDone = run.workTotal - 0.25;
    expect(s.day).toBe(0);
    expect(s.leaderboardUnlocked).toBe(false);

    const next = tick(s);
    expect(next.day).toBe(1);
    expect(next.models).toHaveLength(1);
    expect(next.models[0].score).toBeGreaterThanOrEqual(
      BALANCE.leaderboard.frontierScore,
    );
    expect(next.leaderboardUnlocked).toBe(true);
    expect(isPanelUnlocked(next, "leaderboard")).toBe(true);
  });
});

describe("model tier sanity for leaderboard tests", () => {
  it("uses the small tier as the high-score helper", () => {
    expect(getModelTier("small").baseScore).toBe(45);
  });
});
