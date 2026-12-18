"use client";

import { Mono } from "@/components/ui/mono";
import { getAllocationProjection, getLiveModel } from "@/game";
import { t } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

function ProjectionCell({
  label,
  value,
  danger,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <Mono
        className={cn(
          "mt-0.5 block truncate text-xs font-medium",
          danger ? "text-red-400" : "text-foreground",
        )}
      >
        {value}
      </Mono>
    </div>
  );
}

/**
 * Player-owned split between training and inference. Applies immediately while
 * dragging and shows live projections for the chosen share.
 */
export function AllocationSlider() {
  const game = useGameStore((state) => state.game);
  const setTrainingShare = useGameStore((state) => state.setTrainingShare);

  if (!game) return null;

  const share = game.trainingShare;
  const projection = getAllocationProjection(game, share);
  const live = Boolean(getLiveModel(game));
  const training = game.activeRun !== null;
  const pct = Math.round(projection.trainingShare * 100);

  const etaText =
    projection.etaDays === null
      ? t("training.allocation.etaNone")
      : t("training.allocation.etas", { days: projection.etaDays });

  let hint: { text: string; tone: "muted" | "warn" | "bad" } | null = null;
  if (!live) {
    hint = { text: t("training.allocation.noLive"), tone: "muted" };
  } else if (!training) {
    hint = { text: t("training.allocation.noRun"), tone: "muted" };
  } else if (share >= 100) {
    hint = { text: t("training.allocation.zeroInference"), tone: "bad" };
  } else if (share <= 0) {
    hint = { text: t("training.allocation.zeroTraining"), tone: "warn" };
  } else if (projection.overloaded) {
    hint = { text: t("training.allocation.overloaded"), tone: "bad" };
  }

  return (
    <div className="rounded-md border border-border bg-background p-3">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-xs font-semibold">
          {t("training.allocation.title")}
        </h4>
        <Mono className="text-xs font-medium text-primary">
          {t("training.allocation.share", { pct })}
        </Mono>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={share}
        data-tutorial="allocation-slider"
        aria-label={t("training.allocation.sliderAria")}
        aria-valuetext={t("training.allocation.share", { pct })}
        onChange={(event) => setTrainingShare(Number(event.target.value))}
        className="mt-2.5 h-1.5 w-full cursor-pointer accent-[var(--brand)]"
        style={{ accentColor: "var(--brand)" }}
      />

      <div className="mt-2 flex items-center justify-between text-[10px] leading-none text-muted-foreground">
        <span>{t("training.allocation.sliderAria")}</span>
        <span className="flex items-center gap-2">
          <span className="font-mono tabular-nums">{pct}%</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{100 - pct}%</span>
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-4">
        <ProjectionCell
          label={t("training.allocation.trainingEta")}
          value={etaText}
        />
        <ProjectionCell
          label={t("training.allocation.trainingSpeed")}
          value={formatNumber(projection.trainingCompute, 1)}
        />
        <ProjectionCell
          label={t("training.allocation.inferenceCapacity")}
          value={formatNumber(projection.inferenceCompute, 2)}
        />
        <ProjectionCell
          label={t("training.allocation.demand")}
          value={t("training.allocation.demandValue", {
            demand: formatNumber(projection.demand, 2),
            capacity: formatNumber(projection.inferenceCompute, 2),
          })}
          danger={projection.overloaded && Boolean(live)}
        />
      </div>

      {hint && (
        <p
          className={cn(
            "mt-2.5 text-[11px] leading-snug",
            hint.tone === "bad"
              ? "text-red-400"
              : hint.tone === "warn"
                ? "text-primary"
                : "text-muted-foreground",
          )}
        >
          {hint.text}
        </p>
      )}
    </div>
  );
}
