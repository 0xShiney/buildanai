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
];

export function getTutorialStep(id: TutorialStepId): TutorialStepDef {
  return TUTORIAL_STEPS.find((step) => step.id === id) ?? TUTORIAL_STEPS[4];
}
