"use client";

import { useState } from "react";
import {
  ActionDialogContent,
  DialogEyebrow,
  StatCell,
} from "@/components/ui/blocking-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Mono } from "@/components/ui/mono";
import { Switch } from "@/components/ui/switch";
import { ENTERPRISE } from "@/data/m4";
import { t } from "@/i18n";
import { formatMoney } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

/** Enterprise prospect: sign, counter once (+25%, 30% walk-away), or decline. */
export function EnterpriseDialog({ onClose }: { onClose: () => void }) {
  const game = useGameStore((state) => state.game);
  const resolveProspect = useGameStore((state) => state.resolveProspect);
  const [privateDeploy, setPrivateDeploy] = useState(false);

  const prospect = game?.pendingProspect;
  if (!prospect) return null;

  const value = privateDeploy ? prospect.privateValue : prospect.value;
  const counterValue = privateDeploy
    ? prospect.privateCounterValue
    : prospect.counterValue;
  const daily = value / ENTERPRISE.contractDays;

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <ActionDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("prospect.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 text-lg font-semibold leading-tight tracking-tight">
            {t("prospect.title", { client: prospect.client })}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("prospect.desc", {
              value: formatMoney(prospect.value),
            })}
          </DialogDescription>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <StatCell
              label={t("prospect.offer")}
              value={formatMoney(value)}
            />
            <StatCell
              label={t("prospect.daily", {
                value: formatMoney(daily, { decimals: 0 }),
                days: ENTERPRISE.contractDays,
              })}
              value={formatMoney(prospect.value)}
            />
          </div>

          <div className="mt-4 flex items-start justify-between gap-3 rounded-md border border-border bg-background px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-medium">{t("prospect.private")}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                {t("prospect.privateNote", {
                  compute: ENTERPRISE.privateCompute,
                })}
              </p>
            </div>
            <Switch
              checked={privateDeploy}
              onCheckedChange={setPrivateDeploy}
              aria-label={t("prospect.private")}
              className="mt-0.5 shrink-0"
            />
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            {t("prospect.terms")}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] leading-relaxed text-primary">
            <Mono>{formatMoney(value)}</Mono>
            <span>{t("prospect.daily", { value: formatMoney(daily, { decimals: 0 }), days: ENTERPRISE.contractDays })}</span>
          </p>
          <p className="mt-2 text-[11px] leading-snug text-amber-200">
            {t("prospect.counterRisk", {
              chance: Math.round(ENTERPRISE.walkAwayChance * 100),
            })}
          </p>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => resolveProspect("decline", false)}
              className="bg-background"
            >
              {t("prospect.decline")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => resolveProspect("counter", privateDeploy)}
              className="h-auto whitespace-normal bg-background px-3 py-2 text-center leading-snug"
            >
              {t("prospect.counter", {
                pct: Math.round(ENTERPRISE.counterPct * 100),
              })}{" "}
              · {formatMoney(counterValue)}
            </Button>
            <Button
              type="button"
              onClick={() => resolveProspect("accept", privateDeploy)}
              className="h-auto whitespace-normal px-3 py-2 text-center leading-snug"
            >
              {t("prospect.accept", { value: formatMoney(value) })}
            </Button>
          </div>
        </div>
      </ActionDialogContent>
    </Dialog>
  );
}
