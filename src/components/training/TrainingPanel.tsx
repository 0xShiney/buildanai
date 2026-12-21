"use client";

import { useState } from "react";
import {
  ChartLineUp,
  Check,
  Info,
  LockSimple,
  Warning,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { Progress } from "@/components/ui/progress";
import { BALANCE } from "@/data/balance";
import { DATASETS, getDataset } from "@/data/datasets";
import { MODEL_TIERS } from "@/data/models";
import {
  buildLossSeries,
  getEtaDays,
  getMetrics,
  getPreRunSummary,
  getProjectedTrainingSpeed,
  isModelUnlocked,
  type DatasetId,
  type ModelId,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatGameDate, formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";
import { AllocationSlider } from "./AllocationSlider";
import { LossChart } from "./LossChart";

const EPS = 1e-9;

function modelName(id: ModelId): string {
  return t(`training.model.${id}.name` as MessageKey);
}

function datasetName(id: DatasetId): string {
  return t(`data.name.${id}` as MessageKey);
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-3 py-2.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Mono className="text-right text-xs font-medium text-foreground">{value}</Mono>
    </div>
  );
}

export function TrainingPanel() {
  const game = useGameStore((state) => state.game);
  const locale = useGameStore((state) => state.locale);
  const startTraining = useGameStore((state) => state.startTraining);
  const announceModel = useGameStore((state) => state.announceModel);
  const cancelAnnouncement = useGameStore((state) => state.cancelAnnouncement);
  const [selectedModelId, setSelectedModelId] = useState<ModelId | null>(null);
  const [selectedDatasetId, setSelectedDatasetId] = useState<DatasetId | null>(
    null,
  );

  if (!game) return null;

  const metrics = getMetrics(game);
  const activeRun = game.activeRun;

  if (activeRun) {
    const dataset = getDataset(activeRun.datasetId);
    const pct = Math.min(
      100,
      Math.max(0, (activeRun.workDone / activeRun.workTotal) * 100),
    );
    const remaining = Math.max(0, activeRun.workTotal - activeRun.workDone);
    const etaDays = getEtaDays(remaining, metrics.trainingSpeed);
    const series = buildLossSeries(activeRun, game.seed);
    const stalled = metrics.effectiveCompute <= EPS || metrics.trainingSpeed <= EPS;
    const etaText =
      etaDays === null
        ? t("training.active.etaUnavailable")
        : t("training.active.etaDays", { days: etaDays });

    return (
      <div className="flex flex-col gap-4">
        <section className="surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-semibold">
                {activeRun.kind === "distill"
                  ? t("training.active.distillTitle")
                  : t("training.active.title", {
                      model: modelName(activeRun.modelId),
                    })}
              </h3>
              <Mono className="mt-1 block text-[11px] text-muted-foreground">
                {t("training.active.dataset", {
                  dataset: datasetName(dataset.id),
                  quality: formatNumber(dataset.quality, 0),
                })}
              </Mono>
            </div>
            <Mono className="shrink-0 text-2xl font-semibold leading-none">
              {formatNumber(pct, 0)}%
            </Mono>
          </div>

          <Progress
            value={pct}
            aria-label={t("training.active.title", {
              model: modelName(activeRun.modelId),
            })}
            className="mt-4 h-2 rounded-[3px] bg-background"
          />
          <div className="mt-2 flex items-baseline justify-between gap-3">
            <Mono className="text-[11px] text-muted-foreground">
              {t("training.active.work", {
                done: formatNumber(activeRun.workDone, 1),
                total: formatNumber(activeRun.workTotal, 0),
              })}
            </Mono>
            <Mono className="text-[11px] text-muted-foreground">
              {t("training.active.eta")}: {etaText}
            </Mono>
          </div>
        </section>

        <AllocationSlider />

        {activeRun.pendingDecision && (
          <p className="flex items-start gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2.5 text-xs leading-relaxed text-foreground">
            <Info size={15} className="mt-0.5 shrink-0 text-primary" />
            <span>{t("training.active.paused")}</span>
          </p>
        )}

        {stalled && !activeRun.pendingDecision && (
          <p className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs leading-relaxed text-red-300">
            <Warning size={15} weight="fill" className="mt-0.5 shrink-0" />
            <span>{t("training.active.noCompute")}</span>
          </p>
        )}

        <div className="surface grid grid-cols-3 gap-2 p-3">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("training.active.speed")}
            </p>
            <Mono className="mt-1 block truncate text-xs font-medium">
              {t("training.active.speedValue", {
                value: formatNumber(metrics.trainingSpeed, 1),
              })}
            </Mono>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("training.active.eta")}
            </p>
            <Mono className="mt-1 block truncate text-xs font-medium">
              {etaText}
            </Mono>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("training.active.loss")}
            </p>
            <Mono className="mt-1 block truncate text-xs font-medium">
              {formatNumber(series.at(-1)?.loss ?? 0, 2)}
            </Mono>
          </div>
        </div>

        <section className="surface p-3">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium">
              <ChartLineUp size={14} className="text-primary" />
              {t("training.active.loss")}
            </span>
            <Mono className="text-[10px] text-muted-foreground">
              {formatNumber(pct, 0)}%
            </Mono>
          </div>
          <LossChart run={activeRun} seed={game.seed} />
        </section>

        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {activeRun.kind === "distill"
            ? t("training.active.distillDesc")
            : `${metrics.liveModel ? t("training.active.splitBoth") : t("training.active.splitSolo")} ${t("training.active.checkins")}`}
        </p>
      </div>
    );
  }

  const unlockedModels = MODEL_TIERS.filter((tier) =>
    isModelUnlocked(game, tier.id),
  );
  const defaultModel =
    [...unlockedModels].reverse()[0] ?? MODEL_TIERS[0];
  const modelChoice: ModelId =
    selectedModelId && unlockedModels.some((tier) => tier.id === selectedModelId)
      ? selectedModelId
      : defaultModel.id;

  const ownedDatasets = DATASETS.filter((dataset) =>
    game.ownedDatasets.includes(dataset.id),
  );
  const defaultDataset = [...ownedDatasets].sort(
    (a, b) => b.quality - a.quality,
  )[0];
  const datasetChoice: DatasetId | undefined =
    selectedDatasetId && ownedDatasets.some((item) => item.id === selectedDatasetId)
      ? selectedDatasetId
      : defaultDataset?.id;

  const summary = datasetChoice
    ? getPreRunSummary(game, modelChoice, datasetChoice)
    : null;
  const projectedSpeed = getProjectedTrainingSpeed(game);
  const canStart = Boolean(summary && summary.etaDays !== null && datasetChoice);

  const lastRun = game.lastRun;

  return (
    <div className="flex flex-col gap-4">
      {lastRun && (
        <div className="surface flex items-center justify-between gap-3 px-3 py-2.5">
          <span className="text-xs text-muted-foreground">
            {t("training.setup.last")}
          </span>
          <Mono className="text-right text-xs font-medium">
            {t("training.setup.lastValue", {
              model: modelName(lastRun.modelId),
              score: formatNumber(
                game.models.find((model) => model.tierId === lastRun.modelId)?.score ??
                  game.stats.bestScore,
                1,
              ),
            })}
          </Mono>
        </div>
      )}

      <section className="surface p-4">
        <h3 className="text-sm font-semibold">{t("training.setup.model")}</h3>
        <div className="mt-3 flex flex-col gap-2">
          {MODEL_TIERS.map((tier) => {
            const unlocked = isModelUnlocked(game, tier.id);
            const selected = unlocked && tier.id === modelChoice;
            const requirement = tier.unlockAfter;
            const requirementName = requirement ? modelName(requirement) : "";
            return (
              <button
                key={tier.id}
                type="button"
                disabled={!unlocked}
                aria-pressed={selected}
                aria-label={
                  unlocked
                    ? t("training.setup.tierAria", { model: modelName(tier.id) })
                    : t("training.setup.modelLockedAria", {
                        model: modelName(tier.id),
                        requirement: requirementName,
                      })
                }
                onClick={() => setSelectedModelId(tier.id)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-md border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-border bg-background hover:border-input",
                  !unlocked && "cursor-not-allowed border-border/60 opacity-55 hover:border-border/60",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-transparent",
                  )}
                >
                  {selected && <Check size={10} weight="bold" />}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-medium">{modelName(tier.id)}</span>
                    {!unlocked && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                        <LockSimple size={11} />
                        {t("training.setup.lockedHint", {
                          model: requirementName,
                        })}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">
                    {t(`training.model.${tier.id}.tag` as MessageKey)}
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
                    <Mono className="text-[10px] text-muted-foreground">
                      {t("training.work", { work: tier.work })}
                    </Mono>
                    <Mono className="text-[10px] text-muted-foreground">
                      {t("training.weight", { weight: tier.inferenceWeight })}
                    </Mono>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="surface p-4">
        <h3 className="text-sm font-semibold">{t("training.setup.dataset")}</h3>
        {ownedDatasets.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {t("training.setup.noDataset")}
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {ownedDatasets.map((dataset) => {
              const selected = dataset.id === datasetChoice;
              return (
                <Button
                  key={dataset.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={selected}
                  aria-label={t("training.setup.datasetAria", {
                    dataset: datasetName(dataset.id),
                  })}
                  onClick={() => setSelectedDatasetId(dataset.id)}
                  className={cn(
                    "gap-2",
                    selected &&
                      "border-primary bg-primary/10 text-foreground hover:bg-primary/15",
                  )}
                >
                  {datasetName(dataset.id)}
                  <Mono className="text-[10px] text-muted-foreground">
                    {formatNumber(dataset.quality, 0)}
                  </Mono>
                </Button>
              );
            })}
          </div>
        )}
      </section>

      <section className="surface p-3">
        <AllocationSlider />
      </section>

      <section className="surface p-4">
        <h3 className="text-sm font-semibold">{t("training.summary.title")}</h3>

        {summary && datasetChoice ? (
          <>
            <div className="mt-3 divide-y divide-border overflow-hidden rounded-md border border-border bg-background">
              <SummaryRow
                label={t("training.summary.dataset")}
                value={t("training.summary.datasetValue", {
                  dataset: datasetName(datasetChoice),
                  quality: formatNumber(summary.quality, 0),
                })}
              />
              <SummaryRow
                label={t("training.summary.score")}
                value={t("training.summary.scoreValue", {
                  low: formatNumber(summary.low, 1),
                  high: formatNumber(summary.high, 1),
                })}
              />
              <SummaryRow
                label={t("training.summary.eta")}
                value={
                  summary.etaDays === null
                    ? t("training.summary.etaUnavailable")
                    : t("training.summary.etaValue", { days: summary.etaDays })
                }
              />
              <SummaryRow
                label={t("training.summary.power")}
                value={
                  summary.electricityCost === null
                    ? t("training.summary.powerUnavailable")
                    : t("training.summary.powerValue", {
                        value: formatMoney(summary.electricityCost, {
                          decimals: 2,
                        }),
                      })
                }
              />
              <SummaryRow
                label={t("training.summary.speed")}
                value={t("training.summary.speedValue", {
                  value: formatNumber(projectedSpeed, 1),
                })}
              />
            </div>

            <div className="mt-3 flex flex-col gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <p>
                {summary.withLiveModel
                  ? t("training.summary.splitBoth")
                  : t("training.summary.splitSolo")}
              </p>
              <p>{t("training.summary.decisions")}</p>
              <p>{t("training.summary.scoreNote")}</p>
            </div>

            {!canStart && (
              <p className="mt-3 flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] leading-relaxed text-red-300">
                <Warning size={14} weight="fill" className="mt-0.5 shrink-0" />
                <span>{t("training.summary.noCompute")}</span>
              </p>
            )}

            <div
              className="mt-3 rounded-md border border-border bg-background p-3"
              data-tutorial="announce-next"
            >
              <p className="text-xs font-semibold">
                {t("training.announce.title")}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {t("training.announce.desc")}
              </p>
              {game.announcement ? (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <Mono className="text-[11px] font-medium text-primary">
                    {t("training.announce.active", {
                      model: modelName(game.announcement.modelId),
                      date: formatGameDate(game.announcement.promisedDay, locale),
                      days: Math.max(0, game.announcement.promisedDay - game.day),
                    })}
                  </Mono>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={cancelAnnouncement}
                    className="border-red-500/40 text-red-200 hover:border-red-400 hover:bg-red-500/10 hover:text-red-100"
                  >
                    {t("training.announce.cancel")}
                  </Button>
                </div>
              ) : (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {BALANCE.hype.announce.days.map((days) => (
                    <Button
                      key={days}
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        announceModel(modelChoice, datasetChoice, days)
                      }
                      className="bg-background"
                    >
                      {t("training.announce.button", { days })}
                    </Button>
                  ))}
                </div>
              )}
            </div>

            <Button
              type="button"
              size="lg"
              disabled={!canStart}
              data-tutorial="start-training"
              onClick={() => {
                if (canStart && datasetChoice) {
                  startTraining(modelChoice, datasetChoice);
                }
              }}
              className="mt-4 w-full"
            >
              {t("training.summary.start")}
            </Button>
          </>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            {t("training.setup.noDataset")}
          </p>
        )}
      </section>
    </div>
  );
}

