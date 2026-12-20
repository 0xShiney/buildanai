import { describe, expect, it } from "vitest";
import {
  CLOUD_RENTAL,
  FLYWHEEL,
} from "../../data/m3";
import { getTutorialStep } from "../../data/tutorial";
import { t, type MessageKey } from "../../i18n";
import {
  syncTutorial,
  type GameState,
  type TutorialStepId,
} from "../index";
import { fork, makeGame } from "./testUtils";

/** Every tip that outranks the M3 tips in the tutorial order. */
const PRIOR_STEPS: TutorialStepId[] = [
  "install",
  "data",
  "train",
  "release",
  "overload",
  "overheat",
  "breaker",
  "runway",
  "plus",
  "pro",
  "api",
  "contention",
  "momentum",
  "distill",
];

function activeAfter(
  base: GameState,
  mutate: (state: GameState) => void,
): TutorialStepId | null {
  const s = fork(base);
  s.tutorial = { active: null, completed: [...PRIOR_STEPS], disabled: false };
  mutate(s);
  syncTutorial(s);
  return s.tutorial.active;
}

describe("M3 tutorial triggers", () => {
  it("hire tip fires when cash covers 90 days of payroll after a release", () => {
    const base = makeGame(1);
    expect(
      activeAfter(base, (s) => {
        s.stats.releases = 1;
        s.cash = 100_000;
        s.staff = [];
      }),
    ).toBe("hire");

    // Not before the first release.
    expect(
      activeAfter(base, (s) => {
        s.stats.releases = 0;
        s.cash = 100_000;
      }),
    ).toBeNull();

    // Not when cash cannot cover 90 days of the cheapest hire.
    expect(
      activeAfter(base, (s) => {
        s.stats.releases = 1;
        s.cash = 1_000;
      }),
    ).toBeNull();

    // Not when the team is full.
    expect(
      activeAfter(base, (s) => {
        s.stats.releases = 1;
        s.cash = 100_000;
        s.staff = Array.from({ length: 8 }, (_, index) => ({
          id: `full-${index}`,
          role: "researcher" as const,
          quality: 1,
          traits: [],
          salary: 120,
          hiredDay: 0,
          effectMultiplier: 1,
        }));
      }),
    ).toBeNull();
  });

  it("incident tip fires on the first incident", () => {
    const base = makeGame(2);
    expect(activeAfter(base, (s) => { s.stats.incidents = 1; })).toBe("incident");
    expect(activeAfter(base, () => {})).toBeNull();
  });

  it("flywheel tip fires when the bonus reaches +5 data quality", () => {
    const base = makeGame(3);
    // 20,000 users × 0.3 opt-in / 1,000 = 6.0 bonus.
    expect(activeAfter(base, (s) => { s.users = 20_000; s.trust = 50; })).toBe(
      "flywheel",
    );
    expect(FLYWHEEL.tutorialBonus).toBe(5);
    // Not enough users: bonus stays below 5.
    expect(activeAfter(base, (s) => { s.users = 10_000; s.trust = 50; })).toBeNull();
  });

  it("cloud tip fires after 3 days above 90% rack utilization", () => {
    const base = makeGame(4);
    expect(activeAfter(base, (s) => { s.rackUtilStreak = 3; })).toBe("cloud");
    expect(activeAfter(base, (s) => { s.rackUtilStreak = 2; })).toBeNull();
    expect(CLOUD_RENTAL.tutorialDays).toBe(3);
    expect(CLOUD_RENTAL.tutorialUtilization).toBe(0.9);
  });

  it("region tip fires after 5 red-latency days", () => {
    const base = makeGame(5);
    expect(activeAfter(base, (s) => { s.regionRedStreak = 5; })).toBe("region");
    expect(activeAfter(base, (s) => { s.regionRedStreak = 4; })).toBeNull();
  });

  it("rival tip fires when a rival release passes the player", () => {
    const base = makeGame(6);
    expect(activeAfter(base, (s) => { s.stats.rivalPassedPlayer = true; })).toBe(
      "rival",
    );
  });

  it("poach tip fires on the first poach attempt", () => {
    const base = makeGame(7);
    expect(activeAfter(base, (s) => { s.stats.poachAttempts = 1; })).toBe("poach");
  });

  it("uses the exact English copy from i18n for all seven tips", () => {
    const copy: Record<string, string> = {
      hire: "You can't do this alone.",
      incident: "Your model messed up. User trust is dropping.",
      flywheel: "Your users are your dataset now.",
      cloud: "Burning out your rack? Rent cloud compute.",
      region: "Users there are waiting too long.",
      rival: "Someone just passed you.",
      poach: "They're after your people.",
    };
    for (const id of Object.keys(copy) as TutorialStepId[]) {
      expect(getTutorialStep(id).id).toBe(id);
      expect(t(`tutorial.${id}` as MessageKey)).toBe(copy[id]);
    }
  });
});
