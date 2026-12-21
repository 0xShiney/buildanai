"use client";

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
import type { EndingId } from "@/game";
import { t, type MessageKey } from "@/i18n";
import {
  formatGameDate,
  formatMoney,
  formatNumber,
  formatPercent,
} from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

/** Ending screen: the run's story, then keep playing. */
export function EndingDialog() {
  const game = useGameStore((state) => state.game);
  const dismissEnding = useGameStore((state) => state.dismissEnding);
  const locale = useGameStore((state) => state.locale);

  if (!game || !game.ending || game.endingSeen) return null;
  const ending: EndingId = game.ending;

  return (
    <Dialog open onOpenChange={() => {}}>
      <BlockingDialogContent width="md">
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("ending.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 text-xl font-semibold leading-tight tracking-tight sm:text-2xl">
            {t(`ending.title.${ending}` as MessageKey)}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t(`ending.desc.${ending}` as MessageKey)}
          </DialogDescription>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <StatCell
              label={t("ending.stats.models")}
              value={formatNumber(game.stats.releases, 0)}
            />
            <StatCell
              label={t("ending.stats.peakUsers")}
              value={formatNumber(Math.floor(game.stats.peakUsers), 0)}
            />
            <StatCell
              label={t("ending.stats.revenue")}
              value={formatMoney(game.stats.lifetimeRevenue)}
            />
            <StatCell
              label={t("ending.stats.incidents")}
              value={formatNumber(game.stats.incidents, 0)}
            />
            <StatCell
              label={t("ending.stats.days")}
              value={formatGameDate(game.day, locale)}
            />
            <StatCell
              label={t("ending.stats.equity")}
              value={formatPercent(game.equity, 0)}
            />
          </div>

          {game.ending === "safe" ? (
            <p className="mt-4 rounded-md border border-border bg-background px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              {t("ending.sandbox")}
            </p>
          ) : (
            <p className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-md border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
              <span>{t("ending.stats.raised")}</span>
              <span className="font-mono text-foreground">
                {formatMoney(game.stats.ipoRaised)}
              </span>
            </p>
          )}

          <Button
            type="button"
            size="lg"
            className="mt-5 w-full"
            onClick={dismissEnding}
          >
            {t("ending.continue")}
          </Button>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}
