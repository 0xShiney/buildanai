export type RivalFocus = "plus" | "pro" | "api";

export interface CompetitorDef {
  id: string;
  name: string;
  baseScore: number;
  /** Action frequency multiplier. Higher means more frequent moves. */
  aggression: number;
  /** Paid segment this lab attacks with price cuts. */
  focus: RivalFocus;
}

/** Fictional rival labs. Parody names by default. */
export const COMPETITORS: readonly CompetitorDef[] = [
  {
    id: "closedai",
    name: "ClosedAI",
    baseScore: 58,
    aggression: 1.25,
    focus: "plus",
  },
  {
    id: "mistrail",
    name: "Mistrail",
    baseScore: 52,
    aggression: 0.9,
    focus: "api",
  },
  {
    id: "deepseas",
    name: "DeepSeas",
    baseScore: 46,
    aggression: 1.1,
    focus: "api",
  },
  {
    id: "openal",
    name: "OpenAl",
    baseScore: 43,
    aggression: 1.2,
    focus: "plus",
  },
  {
    id: "anthropos",
    name: "Anthropos",
    baseScore: 40,
    aggression: 0.75,
    focus: "pro",
  },
  {
    id: "metamind",
    name: "MetaMind",
    baseScore: 36,
    aggression: 0.95,
    focus: "pro",
  },
  {
    id: "qwencode",
    name: "Qwencode",
    baseScore: 33,
    aggression: 0.85,
    focus: "plus",
  },
];

export function getCompetitor(id: string): CompetitorDef | undefined {
  return COMPETITORS.find((competitor) => competitor.id === id);
}
