import type {
  GameState,
  StaffMember,
  StaffRoleId,
  StaffTraitId,
} from "../index";
import { addModel, fork, makeGame, makeModelRecord } from "./testUtils";

/** Minimal staff member record for M4 tests. */
export function member(
  role: StaffRoleId,
  id: string,
  options: {
    quality?: number;
    traits?: StaffTraitId[];
    salary?: number;
    effectMultiplier?: number;
  } = {},
): StaffMember {
  return {
    id,
    role,
    quality: options.quality ?? 1,
    traits: options.traits ?? [],
    salary: options.salary ?? 150,
    hiredDay: 0,
    effectMultiplier: options.effectMultiplier ?? 1,
  };
}

export function withStaff(base: GameState, staff: StaffMember[]): GameState {
  const s = fork(base);
  s.staff = staff;
  return s;
}

/** A quiet state: tutorial off, no queued events, plenty of cash. */
export function quietLab(seed = 1, options: { cash?: number } = {}): GameState {
  const s = fork(makeGame(seed));
  s.tutorial = { active: null, completed: [], disabled: true };
  s.events = [];
  s.cash = options.cash ?? 5_000_000;
  return s;
}

/** Adds a live flagship model (web data unless set) and returns the state. */
export function withLiveModel(
  state: GameState,
  options: { score?: number; userCap?: number; datasetId?: "web" | "curated" | "licensed" } = {},
): GameState {
  const live = makeModelRecord(state, "nano", "live", {
    score: options.score ?? 50,
    userCap: options.userCap ?? 200_000,
  });
  if (options.datasetId) live.datasetId = options.datasetId;
  return addModel(state, live);
}

export const SALES = [member("sales", "sales-1"), member("sales", "sales-2")];
