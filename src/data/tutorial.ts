import type { PanelId, TutorialStepId } from "../game/types";

export interface TutorialStepDef {
  id: TutorialStepId;
  priority: number;
  /** Panel that holds the spotlight target. Null closes any open panel. */
  panel: PanelId | null;
  /** Value of the target's data-tutorial attribute. */
  target: string;
  /**
   * sequence: becomes eligible after the previous step is done.
   * condition: shows while a problem persists, clears itself once fixed.
   * once: shows when its trigger fires, stays until skipped.
   */
  condition: "sequence" | "condition" | "once";
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    id: "breaker",
    priority: 100,
    panel: "hq",
    target: "breaker-switch",
    condition: "condition",
  },
  {
    id: "overheat",
    priority: 90,
    panel: "hq",
    target: "cooling-card",
    condition: "condition",
  },
  {
    id: "contention",
    priority: 72,
    panel: "training",
    target: "allocation-slider",
    condition: "once",
  },
  {
    id: "overload",
    priority: 70,
    panel: "hq",
    target: "gpu-shop",
    condition: "condition",
  },
  {
    id: "install",
    priority: 60,
    panel: "hq",
    target: "install-gpu",
    condition: "sequence",
  },
  {
    id: "data",
    priority: 55,
    panel: "data",
    target: "dataset-web",
    condition: "sequence",
  },
  {
    id: "train",
    priority: 50,
    panel: "training",
    target: "start-training",
    condition: "sequence",
  },
  {
    id: "release",
    priority: 45,
    panel: "models",
    target: "release-model",
    condition: "sequence",
  },
  {
    id: "momentum",
    priority: 44,
    panel: "training",
    target: "announce-next",
    condition: "once",
  },
  {
    id: "plus",
    priority: 40,
    panel: "pricing",
    target: "plan-plus",
    condition: "once",
  },
  {
    id: "pro",
    priority: 38,
    panel: "pricing",
    target: "plan-pro",
    condition: "once",
  },
  {
    id: "api",
    priority: 36,
    panel: "pricing",
    target: "plan-api",
    condition: "once",
  },
  {
    id: "distill",
    priority: 34,
    panel: "models",
    target: "distill-action",
    condition: "once",
  },
  {
    id: "runway",
    priority: 30,
    panel: null,
    target: "hud-runway",
    condition: "condition",
  },
  {
    id: "hire",
    priority: 28,
    panel: "staff",
    target: "hire-candidate",
    condition: "once",
  },
  {
    id: "incident",
    priority: 27,
    panel: "staff",
    target: "staff-trust",
    condition: "once",
  },
  {
    id: "flywheel",
    priority: 26,
    panel: "data",
    target: "flywheel-meter",
    condition: "once",
  },
  {
    id: "cloud",
    priority: 25,
    panel: "hq",
    target: "cloud-rental",
    condition: "once",
  },
  {
    id: "region",
    priority: 24,
    panel: null,
    target: "map-layers",
    condition: "once",
  },
  {
    id: "rival",
    priority: 23,
    panel: null,
    target: "news-feed",
    condition: "once",
  },
  {
    id: "poach",
    priority: 22,
    panel: "staff",
    target: "staff-roster",
    condition: "once",
  },
  {
    id: "funding",
    priority: 42,
    panel: "funding",
    target: "funding-offer",
    condition: "once",
  },
  {
    id: "business",
    priority: 35,
    panel: "pricing",
    target: "plan-business",
    condition: "once",
  },
  {
    id: "kpiMiss",
    priority: 33,
    panel: "funding",
    target: "funding-board",
    condition: "once",
  },
  {
    id: "enterprise",
    priority: 21,
    panel: null,
    target: "hud-equity",
    condition: "once",
  },
  {
    id: "inboxMail",
    priority: 43,
    panel: "inbox",
    target: "inbox-list",
    condition: "once",
  },
  {
    id: "worldInbox",
    priority: 39,
    panel: "inbox",
    target: "inbox-list",
    condition: "once",
  },
  {
    id: "research",
    priority: 31,
    panel: "research",
    target: "research-tree",
    condition: "once",
  },
  {
    id: "firstRp",
    priority: 29,
    panel: "research",
    target: "research-rp",
    condition: "once",
  },
  {
    id: "dcMode",
    priority: 20,
    panel: "hq",
    target: "dc-mode",
    condition: "once",
  },
];

export function getTutorialStep(id: TutorialStepId): TutorialStepDef {
  return TUTORIAL_STEPS.find((step) => step.id === id) ?? TUTORIAL_STEPS[4];
}
