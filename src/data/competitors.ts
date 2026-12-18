export interface CompetitorDef {
  id: string;
  name: string;
  baseScore: number;
}

/** Fictional rival labs. Parody names by default. */
export const COMPETITORS: readonly CompetitorDef[] = [
  { id: "closedai", name: "ClosedAI", baseScore: 58 },
  { id: "mistrail", name: "Mistrail", baseScore: 52 },
  { id: "deepseas", name: "DeepSeas", baseScore: 46 },
  { id: "openal", name: "OpenAl", baseScore: 43 },
  { id: "anthropos", name: "Anthropos", baseScore: 40 },
  { id: "metamind", name: "MetaMind", baseScore: 36 },
  { id: "qwencode", name: "Qwencode", baseScore: 33 },
];

export function getCompetitor(id: string): CompetitorDef | undefined {
  return COMPETITORS.find((competitor) => competitor.id === id);
}
