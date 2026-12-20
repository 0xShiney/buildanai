"use client";

import { Flask } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { RED_TEAM } from "@/data/m3";
import { getRedTeamCost, type ModelRecord } from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const SAFETY_OPTIONS: readonly { value: number; key: MessageKey }[] = [
  { value: 0, key: "models.prerelease.safety.capability" },
  { value: 0.5, key: "models.prerelease.safety.balanced" },
  { value: 1, key: "models.prerelease.safety.safety" },
];

/**
 * Pre-release checks shared by the reveal dialog and the Models panel:
 * post-training safety split, projected benchmark, red team cost, and the
 * revealed true capability after the eval.
 */
export function PreReleasePanel({
  model,
  compact = false,
}: {
  model: ModelRecord;
  compact?: boolean;
}) {
  const game = useGameStore((state) => state.game);
  const redTeamEval = useGameStore((state) => state.redTeamEval);
  const setModelSafetyShare = useGameStore((state) => state.setModelSafetyShare);

  if (!game) return null;

  const cost = getRedTeamCost(model.tierId);
  const affordable = game.cash + 1e-9 >= cost;
  const safetyShare = model.safetyShare ?? RED_TEAM.defaultSafetyShare;
  const redDone = Boolean(model.redTeamDone);
  const gap = model.gap ?? 0;
  const trueCapability = model.trueCapability ?? model.score;

  return (
    <section
      className={cn(
        "rounded-md border border-border bg-background p-3",
        compact ? "mt-3" : "mt-4",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold">{t("models.prerelease.title")}</h4>
        {redDone && (
          <span className="rounded-sm bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-primary">
            {t("models.prerelease.done")}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {SAFETY_OPTIONS.map((option) => {
          const active = Math.abs(safetyShare - option.value) < 1e-9;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => setModelSafetyShare(model.id, option.value)}
              className={cn(
                "rounded-md border px-2 py-1 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {t(option.key)}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
        {t("models.prerelease.safety")}: {t("models.prerelease.safetyNote")}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="min-w-0 rounded-md border border-border bg-card px-2.5 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("models.prerelease.benchmark")}
          </p>
          <Mono className="mt-0.5 block text-lg font-semibold leading-none">
            {formatNumber(model.score, 1)}
          </Mono>
        </div>
        <div className="min-w-0 rounded-md border border-border bg-card px-2.5 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("models.prerelease.true")}
          </p>
          {redDone ? (
            <Mono className="mt-0.5 block text-lg font-semibold leading-none text-primary">
              {formatNumber(trueCapability, 1)}
            </Mono>
          ) : (
            <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">
              {t("models.prerelease.hidden")}
            </span>
          )}
        </div>
      </div>
      {redDone && (
        <Mono className="mt-2 block text-[11px] text-muted-foreground">
          {t("models.prerelease.gap", { value: formatNumber(gap, 2) })}
        </Mono>
      )}

      <div className="mt-3 border-t border-border pt-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium">{t("models.prerelease.redteam")}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              {t("models.prerelease.cost", { cost: formatMoney(cost) })}
            </p>
          </div>
          {!redDone && (
            <Button
              type="button"
              size="xs"
              disabled={!affordable}
              onClick={() => redTeamEval(model.id)}
              className="shrink-0 gap-1.5"
            >
              <Flask size={12} />
              {t("models.prerelease.run")}
            </Button>
          )}
        </div>
        {!redDone && !affordable && (
          <p className="mt-1.5 text-[11px] text-red-300">
            {t("models.prerelease.noCash", { cost: formatMoney(cost) })}
          </p>
        )}
      </div>

      <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
        {t("models.prerelease.note")}
      </p>
    </section>
  );
}
