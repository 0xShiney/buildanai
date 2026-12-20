"use client";

import { useState } from "react";
import { Flask, Info, Rocket, Trash, Warning } from "@phosphor-icons/react";
import { PreReleasePanel } from "@/components/models/PreReleasePanel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { Progress } from "@/components/ui/progress";
import { MODEL_TIERS, getModelTier } from "@/data/models";
import {
  getAutoFreeServingModel,
  getFreeServingModel,
  getLiveModel,
  getMetrics,
  getIdleModels,
  isModelUnlocked,
  isReleasedModel,
  type DatasetId,
  type ModelId,
  type ModelRecord,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

function modelName(id: ModelId): string {
  return t(`training.model.${id}.name` as MessageKey);
}

function datasetName(id: DatasetId): string {
  return t(`data.name.${id}` as MessageKey);
}

function displayName(model: ModelRecord): string {
  const base = modelName(model.tierId);
  return model.distilledFrom
    ? t("models.mini.name", { model: base })
    : base;
}

function Categories({
  scores,
}: {
  scores: { chat: number; code: number; reasoning: number };
}) {
  return (
    <Mono className="block text-[11px] leading-relaxed text-muted-foreground">
      {t("models.categories", {
        chat: formatNumber(scores.chat, 1),
        code: formatNumber(scores.code, 1),
        reasoning: formatNumber(scores.reasoning, 1),
      })}
    </Mono>
  );
}

export function ModelsPanel() {
  const game = useGameStore((state) => state.game);
  const releaseModel = useGameStore((state) => state.releaseModel);
  const togglePanel = useGameStore((state) => state.togglePanel);
  const distillModel = useGameStore((state) => state.distillModel);
  const setFreeServingModel = useGameStore((state) => state.setFreeServingModel);
  const deprecateModel = useGameStore((state) => state.deprecateModel);
  const [retireId, setRetireId] = useState<string | null>(null);

  if (!game) return null;

  const metrics = getMetrics(game);
  const live = getLiveModel(game);
  const freeServing = getFreeServingModel(game);
  const autoServing = getAutoFreeServingModel(game);
  const idle = getIdleModels(game);
  const idleIds = new Set(idle.map((model) => model.id));
  const ready = game.models.filter((model) => model.status === "trained");
  const released = game.models.filter((model) => isReleasedModel(model));
  const livePct = live
    ? Math.min(100, Math.max(0, (game.users / Math.max(1, live.userCap)) * 100))
    : 0;

  const canDistill = (model: ModelRecord): boolean =>
    (model.status === "live" || model.status === "retired") &&
    !model.deprecated &&
    !game.models.some((item) => item.distilledFrom === model.id);

  const tutorialDistillId = released.find((model) => canDistill(model))?.id;
  const distillRunning = game.activeRun?.kind === "distill";
  const retiring = retireId
    ? game.models.find((model) => model.id === retireId) ?? null
    : null;
  const retiringDrain = retiring
    ? idleIds.has(retiring.id)
      ? metrics.drain / Math.max(1, idle.length)
      : 0
    : 0;

  return (
    <>
    <div className="flex flex-col gap-4">
      {!live && (
        <p className="flex items-start gap-2 rounded-md border border-border bg-background px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>{t("models.noLive")}</span>
        </p>
      )}

      {live && (
        <section className="surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-sm bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-primary">
                {t("models.live.badge")}
              </span>
              <h3 className="mt-2 text-base font-semibold leading-none">
                {modelName(live.tierId)}
              </h3>
              <Mono className="mt-1.5 block text-[11px] text-muted-foreground">
                {t("models.trainedOn", {
                  dataset: datasetName(live.datasetId),
                })}
              </Mono>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {t("models.scoreLabel")}
              </p>
              <Mono className="mt-1 block text-2xl font-semibold leading-none">
                {formatNumber(live.score, 1)}
              </Mono>
            </div>
          </div>

          <div className="mt-3">
            <Categories scores={live.categoryScores} />
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">
                {t("models.stats.cap")}
              </span>
              <Mono className="text-[11px] font-medium">
                {t("models.stats.capValue", {
                  users: formatNumber(Math.floor(game.users), 0),
                  cap: formatNumber(live.userCap, 0),
                })}
              </Mono>
            </div>
            <Progress
              value={livePct}
              aria-label={t("models.stats.cap")}
              className="mt-1.5 h-2 rounded-[3px] bg-background"
            />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {t("models.stats.weight")}
              </p>
              <Mono className="mt-1 block truncate text-xs font-medium">
                {t("models.stats.weightValue", {
                  value: formatNumber(live.inferenceWeight, 2),
                })}
              </Mono>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {t("models.stats.demand")}
              </p>
              <Mono
                className={cn(
                  "mt-1 block truncate text-xs font-medium",
                  metrics.overloaded && "text-red-400",
                )}
              >
                {t("models.stats.demandValue", {
                  value: formatNumber(metrics.demand, 2),
                })}
              </Mono>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {t("models.stats.latency")}
              </p>
              <Mono
                className={cn(
                  "mt-1 block truncate text-xs font-medium",
                  metrics.overloaded && "text-red-400",
                )}
              >
                {t("models.stats.latencyValue", {
                  ms: metrics.latencyMs,
                })}
              </Mono>
            </div>
          </div>

          {game.migrationDipDays > 0 && (
            <p className="mt-4 flex items-start gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2.5 text-[11px] leading-relaxed text-foreground">
              <Info size={14} className="mt-0.5 shrink-0 text-primary" />
              <span>{t("models.migrate", { days: game.migrationDipDays })}</span>
            </p>
          )}

          {metrics.overloaded && (
            <div className="mt-3 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2.5">
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-red-300">
                <Warning size={14} weight="fill" className="mt-0.5 shrink-0" />
                <span>{t("models.overload")}</span>
              </p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => togglePanel("hq")}
                className="mt-2 border-red-500/40 text-red-200 hover:border-red-400 hover:bg-red-500/10 hover:text-red-100"
              >
                {t("models.addCompute")}
              </Button>
            </div>
          )}
        </section>
      )}

      {/* Ready to release */}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t("models.ready.title")}</h3>
        {ready.length === 0 ? (
          <p className="rounded-md border border-dashed border-border bg-background/40 px-4 py-4 text-xs leading-relaxed text-muted-foreground">
            {t("models.ready.empty")}
          </p>
        ) : (
          ready.map((model, index) => {
            const name = modelName(model.tierId);
            const tier = getModelTier(model.tierId);
            return (
              <article key={model.id} className="surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold">{name}</h4>
                    <Mono className="mt-1 block text-[11px] text-muted-foreground">
                      {t("models.trainedOn", {
                        dataset: datasetName(model.datasetId),
                      })}
                    </Mono>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      {t("models.scoreLabel")}
                    </p>
                    <Mono className="mt-1 block text-xl font-semibold leading-none">
                      {formatNumber(model.score, 1)}
                    </Mono>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <Categories scores={model.categoryScores} />
                </div>

                {model.revealed && <PreReleasePanel model={model} compact />}

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
                  <div className="min-w-0">
                    <Mono className="block text-[11px] text-muted-foreground">
                      {t("models.ready.userCap", {
                        value: formatNumber(model.userCap, 0),
                      })}
                    </Mono>
                    <Mono className="mt-0.5 block text-[11px] text-muted-foreground">
                      {t("training.weight", { weight: tier.inferenceWeight })}
                    </Mono>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => releaseModel(model.id)}
                    data-tutorial={index === 0 ? "release-model" : undefined}
                    aria-label={t("models.ready.releaseAria", { model: name })}
                    className="shrink-0 gap-1.5"
                  >
                    <Rocket size={14} weight="fill" />
                    {t("models.ready.release")}
                  </Button>
                </div>
              </article>
            );
          })
        )}
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {t("models.ready.note")}
        </p>
      </section>

      {/* Free-tier serving */}
      <section className="surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{t("models.serving.title")}</h3>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
              {t("models.serving.autoHint")}
            </p>
          </div>
          {game.freeServingModelId !== null && autoServing && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setFreeServingModel(null)}
              className="shrink-0"
            >
              {t("models.serving.auto", {
                model: displayName(autoServing),
              })}
            </Button>
          )}
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-3">
          <span className="text-[11px] text-muted-foreground">
            {freeServing
              ? t("models.serving.inUse")
              : t("models.noLive")}
          </span>
          {freeServing && (
            <Mono className="text-xs font-medium">
              {displayName(freeServing)}
            </Mono>
          )}
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {t("models.serving.note")}
        </p>

        <div className="mt-3 border-t border-border pt-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[11px] text-muted-foreground">
              {t("models.drain.title")}
            </span>
            <Mono
              className={cn(
                "text-[11px] font-medium",
                idle.length > 0 ? "text-primary" : "text-muted-foreground",
              )}
            >
              {idle.length > 0
                ? t("models.drain.value", {
                    value: formatNumber(metrics.drain, 2),
                  })
                : t("models.drain.none")}
            </Mono>
          </div>
        </div>
      </section>

      {/* Released models: flagship, former flagships, minis */}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t("models.released.title")}</h3>
        {released.length === 0 ? (
          <p className="rounded-md border border-dashed border-border bg-background/40 px-4 py-4 text-xs leading-relaxed text-muted-foreground">
            {t("models.released.empty")}
          </p>
        ) : (
          released.map((model) => {
            const display = displayName(model);
            const name = model.distilledFrom ? display : modelName(model.tierId);
            const isFlagship = model.status === "live";
            const isFreeServing = freeServing?.id === model.id;
            const distillable = canDistill(model);
            const running =
              game.activeRun?.kind === "distill" &&
              game.activeRun.distillFrom === model.id;
            const canRetire =
              (model.status === "retired" || model.status === "mini") &&
              !model.deprecated && !isFreeServing;
            const statusLabel = t(
              `models.status.${model.status}` as MessageKey,
            );

            return (
              <article
                key={model.id}
                className={cn(
                  "surface p-3.5",
                  model.deprecated && "opacity-55",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-sm font-semibold">{name}</h4>
                      <span
                        className={cn(
                          "rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider",
                          isFlagship
                            ? "bg-primary/15 text-primary"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {statusLabel}
                      </span>
                      {isFreeServing && (
                        <span className="rounded-sm bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-primary">
                          {t("models.serving.inUse")}
                        </span>
                      )}
                      {model.deprecated && (
                        <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-muted-foreground">
                          {t("models.deprecated.badge")}
                        </span>
                      )}
                    </div>
                    <Mono className="mt-1.5 block text-[11px] text-muted-foreground">
                      {t("models.stats.weightValue", {
                        value: formatNumber(model.inferenceWeight, 2),
                      })}
                    </Mono>
                    {isFlagship && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {t("models.flagshipServing")}
                      </p>
                    )}
                    {idleIds.has(model.id) && (
                      <p className="mt-1 text-[11px] text-primary">
                        {t("models.drain.value", {
                          value: formatNumber(
                            metrics.drain /
                              Math.max(1, idle.length),
                            2,
                          ),
                        })}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      {t("models.scoreLabel")}
                    </p>
                    <Mono className="mt-1 block text-lg font-semibold leading-none">
                      {formatNumber(model.score, 1)}
                    </Mono>
                  </div>
                </div>

                {!model.deprecated && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    {!isFreeServing && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setFreeServingModel(model.id)}
                        aria-label={t("models.serving.aria", {
                          model: display,
                        })}
                        className="bg-background"
                      >
                        {t("models.serving.use")}
                      </Button>
                    )}
                    {distillable && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={game.activeRun !== null || running}
                        data-tutorial={
                          model.id === tutorialDistillId
                            ? "distill-action"
                            : undefined
                        }
                        onClick={() => distillModel(model.id)}
                        aria-label={t("models.distill.aria", { model: name })}
                        className="bg-background"
                      >
                        <Flask size={13} />
                        {running
                          ? t("models.distill.running")
                          : t("models.distill.button")}
                      </Button>
                    )}
                    {canRetire && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setRetireId(model.id)}
                        aria-label={t("models.retire.aria", { model: name })}
                        className="text-muted-foreground hover:text-red-300"
                      >
                        <Trash size={13} />
                        {t("models.retire")}
                      </Button>
                    )}
                  </div>
                )}
                {distillable && !model.deprecated && (
                  <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                    {game.activeRun !== null
                      ? game.activeRun.kind === "distill"
                        ? t("models.distill.running")
                        : t("models.distill.needIdle")
                      : t("models.distill.cost")}
                  </p>
                )}
                {(model.status === "retired" || model.status === "mini") &&
                  !model.deprecated &&
                  isFreeServing && (
                    <p className="mt-1.5 text-[11px] leading-snug text-red-300">
                      {t("models.retire.needReassign")}
                    </p>
                  )}
              </article>
            );
          })
        )}
        {distillRunning && (
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {t("models.distill.running")}
          </p>
        )}
      </section>

      {/* Roadmap */}
      <section className="surface p-4">
        <h3 className="text-sm font-semibold">{t("models.roadmap.title")}</h3>
        <div className="mt-3 flex flex-col gap-2">
          {MODEL_TIERS.map((tier) => {
            const unlocked = isModelUnlocked(game, tier.id);
            const isLive = live?.tierId === tier.id;
            const isReady = ready.some((model) => model.tierId === tier.id);
            const isRetired = game.models.some(
              (model) =>
                model.tierId === tier.id && model.status === "retired",
            );
            let statusKey: MessageKey;
            if (isLive) statusKey = "models.roadmap.live";
            else if (isReady) statusKey = "models.roadmap.trained";
            else if (isRetired) statusKey = "models.roadmap.retired";
            else if (!unlocked) statusKey = "models.roadmap.locked";
            else statusKey = "models.roadmap.unlocked";
            const requirement = tier.unlockAfter;
            const requirementName = requirement ? modelName(requirement) : "";

            return (
              <div
                key={tier.id}
                className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      isLive
                        ? "bg-primary"
                        : unlocked
                          ? "bg-muted-foreground"
                          : "bg-border",
                    )}
                  />
                  <span className="truncate text-xs font-medium">
                    {modelName(tier.id)}
                  </span>
                </div>
                <span
                  className={cn(
                    "shrink-0 text-right text-[10px] font-medium uppercase leading-tight tracking-wider",
                    isLive ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {t(statusKey)}
                  {!unlocked && (
                    <span className="mt-0.5 block normal-case tracking-normal text-muted-foreground/80">
                      {t("models.roadmap.unlock", { model: requirementName })}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>

    <AlertDialog
      open={retiring !== null}
      onOpenChange={(open) => {
        if (!open) setRetireId(null);
      }}
    >
      <AlertDialogContent className="gap-4 rounded-lg border border-border bg-card p-5 ring-0 sm:max-w-md">
        {retiring && (
          <>
            <AlertDialogHeader className="gap-2 text-left sm:place-items-start sm:text-left">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-red-400">
                {t("models.retire")}
              </p>
              <AlertDialogTitle className="text-base font-semibold leading-tight tracking-tight sm:text-lg">
                {t("models.retire.title", { model: displayName(retiring) })}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
                {t("models.retire.desc")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-1.5 rounded-md border border-border bg-background px-3 py-2.5 text-xs">
              <Mono className="block text-primary">
                {retiringDrain > 1e-9
                  ? t("models.retire.saves", {
                      value: formatNumber(retiringDrain, 2),
                    })
                  : t("models.retire.savesNone")}
              </Mono>
              <span className="text-muted-foreground">
                {t("models.retire.costTrust")}
              </span>
              <span className="text-muted-foreground">
                {retiring.servedFree
                  ? t("models.retire.costChurn")
                  : t("models.retire.costNoChurn")}
              </span>
            </div>
            <AlertDialogFooter className="-mx-5 -mb-5 mt-1 flex flex-col-reverse gap-2 rounded-b-lg border-t border-border bg-background px-5 py-3 sm:flex-row sm:justify-end">
              <AlertDialogCancel variant="outline" size="sm">
                {t("models.retire.cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                size="sm"
                onClick={() => {
                  deprecateModel(retiring.id);
                  setRetireId(null);
                }}
              >
                {t("models.retire.confirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
