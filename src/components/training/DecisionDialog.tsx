"use client";

import {
  ArrowCounterClockwise,
  ArrowRight,
  Check,
  Warning,
  X,
} from "@phosphor-icons/react";
import { BlockingDialogContent } from "@/components/ui/blocking-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DecisionChoice, PendingDecision } from "@/game";
import { t } from "@/i18n";

interface DecisionDialogProps {
  pending: PendingDecision;
  total: number;
  onChoose: (choice: DecisionChoice) => void;
}

export function DecisionDialog({
  pending,
  total,
  onChoose,
}: DecisionDialogProps) {
  const isSpike = pending.kind === "lossSpike";

  const title = isSpike
    ? t("decision.lossSpike.title")
    : t("decision.dirtyData.title");
  const description = isSpike
    ? t("decision.lossSpike.desc")
    : t("decision.dirtyData.desc");

  const safeChoice: DecisionChoice = isSpike ? "rollback" : "clean";
  const riskyChoice: DecisionChoice = isSpike ? "continue" : "ignore";

  const safeTitle = isSpike
    ? t("decision.lossSpike.rollback")
    : t("decision.dirtyData.clean");
  const safeEffect = isSpike
    ? t("decision.lossSpike.rollbackEffect")
    : t("decision.dirtyData.cleanEffect");
  const riskyTitle = isSpike
    ? t("decision.lossSpike.continue")
    : t("decision.dirtyData.ignore");
  const riskyEffect = isSpike
    ? t("decision.lossSpike.continueEffect")
    : t("decision.dirtyData.ignoreEffect");

  const SafeIcon = isSpike ? ArrowCounterClockwise : Check;
  const RiskyIcon = isSpike ? ArrowRight : X;

  return (
    <Dialog open onOpenChange={() => {}}>
      <BlockingDialogContent>
        <div className="p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            {t("decision.eyebrow", { current: pending.index + 1, total })}
          </p>

          <div className="mt-3 flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-red-500/40 bg-red-500/10 text-red-400">
              <Warning size={20} weight="fill" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold leading-tight tracking-tight">
                {title}
              </DialogTitle>
              <DialogDescription className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {description}
              </DialogDescription>
            </div>
          </div>

          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              size="lg"
              onClick={() => onChoose(safeChoice)}
              className="h-auto min-h-[64px] flex-col items-start justify-start gap-1 whitespace-normal px-3 py-3 text-left"
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                <SafeIcon size={15} weight="bold" />
                {safeTitle}
              </span>
              <span className="text-[11px] font-normal leading-snug opacity-85">
                {safeEffect}
              </span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => onChoose(riskyChoice)}
              className="h-auto min-h-[64px] flex-col items-start justify-start gap-1 whitespace-normal bg-background px-3 py-3 text-left"
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                <RiskyIcon size={15} weight="bold" />
                {riskyTitle}
              </span>
              <span className="text-[11px] font-normal leading-snug text-muted-foreground">
                {riskyEffect}
              </span>
            </Button>
          </div>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}
