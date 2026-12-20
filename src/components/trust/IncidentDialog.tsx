"use client";

import { Warning } from "@phosphor-icons/react";
import {
  BlockingDialogContent,
  DialogEyebrow,
  StatCell,
} from "@/components/ui/blocking-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { TRUST } from "@/data/m3";
import { t, type MessageKey } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

export function IncidentDialog() {
  const game = useGameStore((state) => state.game);
  const respondIncident = useGameStore((state) => state.respondIncident);

  const incident = game?.pendingIncident;
  if (!game || !incident) return null;

  const cost = TRUST.postmortem.cost;
  const affordable = game.cash + 1e-9 >= cost;
  const descParams = {
    hours: incident.hours ?? 0,
    trust: formatNumber(incident.trustLoss, 0),
  };

  return (
    <Dialog open onOpenChange={() => {}}>
      <BlockingDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow tone="danger">{t("incident.eyebrow")}</DialogEyebrow>

          <div className="mt-3 flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-red-500/40 bg-red-500/10 text-red-400">
              <Warning size={20} weight="fill" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold leading-tight tracking-tight">
                {t(`incident.title.${incident.type}` as MessageKey)}
              </DialogTitle>
              <DialogDescription className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t(`incident.desc.${incident.type}` as MessageKey, descParams)}
              </DialogDescription>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <StatCell
              label={t("staff.trust.title")}
              value={formatNumber(game.trust, 0)}
            />
            <StatCell
              label={t("goal.cash")}
              value={formatMoney(game.cash)}
            />
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <Button
              type="button"
              disabled={!affordable}
              onClick={() => respondIncident("postmortem")}
              className="h-auto w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left"
            >
              <span className="text-sm font-semibold">
                {t("incident.postmortem")}
              </span>
              <span className="text-[11px] font-normal opacity-90">
                {t("incident.postmortemEffect")}
              </span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => respondIncident("deny")}
              className="h-auto w-full flex-col items-start gap-0.5 bg-background px-3 py-2.5 text-left"
            >
              <span className="text-sm font-semibold">
                {t("incident.deny")}
              </span>
              <span className="text-[11px] font-normal text-muted-foreground">
                {t("incident.denyEffect")}
              </span>
            </Button>
            {!affordable && (
              <p className="text-[11px] text-red-300">
                {t("models.prerelease.noCash", {
                  cost: formatMoney(cost),
                })}
              </p>
            )}
          </div>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}
