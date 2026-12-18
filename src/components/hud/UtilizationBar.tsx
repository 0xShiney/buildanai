"use client";

import { Warning } from "@phosphor-icons/react";
import { Mono } from "@/components/ui/mono";
import type { Metrics } from "@/game";
import { t } from "@/i18n";
import { formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

interface UtilizationBarProps {
  metrics: Metrics;
}

/**
 * One bar for the whole rack: training and inference segments, with a demand
 * line overlaid. Red means users are queuing for capacity they cannot get.
 */
export function UtilizationBar({ metrics }: UtilizationBarProps) {
  const live = metrics.liveModel;
  const overloaded = metrics.overloaded;
  const finite = Number.isFinite(metrics.utilization);

  const trainingCompute =
    live && metrics.isTraining
      ? metrics.effectiveCompute * metrics.trainingShare
      : 0;
  const inferenceCompute = live ? metrics.inferenceCompute : 0;
  const demand = live ? metrics.demand : 0;
  const scale = Math.max(metrics.effectiveCompute, demand);
  const toPct = (value: number) =>
    scale > 0 ? Math.max(0, Math.min(100, (value / scale) * 100)) : 0;

  const trainingPct = toPct(trainingCompute);
  const inferencePct = toPct(inferenceCompute);
  const demandPct = toPct(demand);
  const overloadStart = trainingPct + inferencePct;
  const overflowPct =
    live && overloaded ? Math.max(0, demandPct - overloadStart) : 0;

  let pctLabel = "0%";
  if (live) pctLabel = finite ? formatPercent(metrics.utilization, 0) : "∞";
  const ariaPct = pctLabel === "∞" ? "100" : pctLabel.replace("%", "");

  const trainPctValue = Math.round(metrics.trainingShare * 100);
  const splitCaption =
    metrics.isTraining && live
      ? t("hud.splitBoth", {
          training: trainPctValue,
          inference: 100 - trainPctValue,
        })
      : metrics.isTraining
        ? t("hud.splitTrainingOnly")
        : live
          ? t("hud.splitInferenceOnly")
          : null;

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            {t("hud.inference")}
          </span>
          {live && overloaded && (
            <span className="inline-flex items-center gap-1 rounded-sm bg-red-500/15 px-1.5 py-0.5 text-[10px] font-medium leading-none text-red-400">
              <Warning size={11} weight="fill" />
              {t("hud.overloaded")}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 text-[11px] leading-none">
          {!live ? (
            <span className="text-muted-foreground">{t("hud.noLiveModel")}</span>
          ) : (
            <>
              <Mono className={overloaded ? "text-red-400" : "text-foreground"}>
                {t("hud.utilization", {
                  demand: formatNumber(metrics.demand, 2),
                  capacity: formatNumber(metrics.inferenceCompute, 2),
                })}
              </Mono>
              <Mono
                className={cn(
                  "whitespace-nowrap",
                  overloaded ? "text-red-400" : "text-muted-foreground",
                )}
                title={t("hud.latency", { ms: metrics.latencyMs })}
              >
                {t("hud.latency", { ms: metrics.latencyMs })}
              </Mono>
            </>
          )}
        </div>
      </div>

      <div
        role="progressbar"
        aria-label={t("hud.utilAria", { pct: ariaPct })}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.max(0, Number(ariaPct)))}
        aria-valuetext={pctLabel}
        className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-[3px] border border-border bg-[#17171b]"
      >
        {trainingPct > 0 && (
          <div
            className="absolute inset-y-0 left-0 bg-[#52525b] transition-[width] duration-300 ease-out"
            style={{ width: `${trainingPct}%` }}
          />
        )}
        {inferencePct > 0 && (
          <div
            className={cn(
              "absolute inset-y-0 transition-[left,width] duration-300 ease-out",
              overloaded ? "bg-red-500" : "bg-primary",
            )}
            style={{
              left: `${trainingPct}%`,
              width: `${inferencePct}%`,
            }}
          />
        )}
        {overflowPct > 0 && (
          <div
            className="absolute inset-y-0 bg-red-500/45 transition-[width] duration-300 ease-out"
            style={{
              left: `${overloadStart}%`,
              width: `${overflowPct}%`,
            }}
          />
        )}
        {live && demandPct > 0 && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-foreground"
            style={{ left: `${demandPct}%` }}
          />
        )}
      </div>

      {(live || metrics.isTraining) && (
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] leading-none text-muted-foreground">
          <span className="flex shrink-0 items-center gap-2.5">
            <span className="flex items-center gap-1">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-[1px] bg-[#52525b]"
              />
              {t("hud.legendTraining")}
            </span>
            <span className="flex items-center gap-1">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-[1px] bg-primary"
              />
              {t("hud.legendInference")}
            </span>
            <span className="flex items-center gap-1">
              <span
                aria-hidden="true"
                className="h-2 w-0.5 bg-foreground"
              />
              {t("hud.legendDemand")}
            </span>
          </span>
          {splitCaption && <span className="truncate">{splitCaption}</span>}
        </div>
      )}
    </div>
  );
}
