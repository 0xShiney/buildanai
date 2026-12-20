"use client";

import { Check, Database } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { DATASETS, type Dataset } from "@/data/datasets";
import { FLYWHEEL } from "@/data/m3";
import {
  getFlywheelBonus,
  getOptInRate,
  getOptInUsers,
  isDatasetOwned,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const EPS = 1e-9;

function datasetName(dataset: Dataset): string {
  return t(`data.name.${dataset.id}` as MessageKey);
}

export function DataPanel() {
  const game = useGameStore((state) => state.game);
  const acquireDataset = useGameStore((state) => state.acquireDataset);
  const setForcedCollection = useGameStore((state) => state.setForcedCollection);

  if (!game) return null;

  const optInRate = getOptInRate(game);
  const optInUsers = getOptInUsers(game);
  const bonus = getFlywheelBonus(game);
  const forced = game.forcedCollection;
  const meterPct = Math.min(100, (bonus / FLYWHEEL.cap) * 100);

  return (
    <div className="flex flex-col gap-3">
      <section className="surface p-4" data-tutorial="flywheel-meter">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Database size={15} className="shrink-0 text-primary" />
              {t("data.flywheel.title")}
            </h3>
            <Mono className="mt-1 block text-[11px] text-primary">
              {t("data.flywheel.bonus", { value: formatNumber(bonus, 1) })}
            </Mono>
          </div>
          <Mono className="shrink-0 text-2xl font-semibold leading-none">
            +{formatNumber(bonus, 1)}
          </Mono>
        </div>
        <Progress
          value={meterPct}
          aria-label={t("data.flywheel.title")}
          className="mt-3 h-2 rounded-[3px] bg-background"
        />
        <Mono className="mt-2 block text-[11px] text-muted-foreground">
          {t("data.flywheel.optIn", {
            pct: Math.round(optInRate * 100),
            users: formatNumber(Math.floor(optInUsers), 0),
          })}
        </Mono>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
          {t("data.flywheel.formula")}
        </p>

        <div className="mt-3 flex items-start justify-between gap-3 border-t border-border pt-3">
          <div className="min-w-0">
            <p className="text-xs font-medium">{t("data.flywheel.forced")}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              {t("data.flywheel.forcedDesc")}
            </p>
          </div>
          <Switch
            checked={forced}
            onCheckedChange={setForcedCollection}
            aria-label={t("data.flywheel.forced")}
            className="mt-0.5 shrink-0"
          />
        </div>
        {forced && (
          <p className="mt-2 rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-red-300">
            {t("data.flywheel.forcedWarn")}
          </p>
        )}
      </section>
      {DATASETS.map((dataset) => {
        const owned = isDatasetOwned(game, dataset.id);
        const name = datasetName(dataset);
        const price = formatMoney(dataset.price);
        const affordable = game.cash + EPS >= dataset.price;
        const free = dataset.price === 0;

        return (
          <section
            key={dataset.id}
            className={cn(
              "surface p-4",
              owned && "border-primary/40",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t(`data.desc.${dataset.id}` as MessageKey)}
                </p>
              </div>
              {owned ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-primary/15 px-2 py-1 text-[10px] font-medium uppercase leading-none tracking-wider text-primary">
                  <Check size={12} weight="bold" />
                  {t("data.owned")}
                </span>
              ) : (
                <Mono className="shrink-0 text-xs font-medium text-foreground">
                  {free ? t("data.priceFree") : price}
                </Mono>
              )}
            </div>

            <div className="mt-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">
                  {t("data.quality", { quality: formatNumber(dataset.quality, 0) })}
                </span>
                <Mono className="text-[11px] font-medium">
                  {formatNumber(dataset.quality, 0)}
                </Mono>
              </div>
              <Progress
                value={dataset.quality}
                aria-label={t("data.quality", {
                  quality: formatNumber(dataset.quality, 0),
                })}
                className="mt-1.5 h-1.5 rounded-[3px] bg-background"
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="min-w-0 text-[11px] leading-snug text-muted-foreground">
                {owned ? t("data.reusable") : free ? t("data.priceFree") : ""}
              </span>
              {!owned && (
                <Button
                  type="button"
                  size="sm"
                  disabled={!affordable}
                  onClick={() => acquireDataset(dataset.id)}
                  data-tutorial={dataset.id === "web" ? "dataset-web" : undefined}
                  aria-label={
                    free
                      ? t("data.getAria", { dataset: name })
                      : t("data.buyAria", { dataset: name, price })
                  }
                  className="shrink-0 gap-2"
                >
                  {free ? t("data.get") : t("data.buy")}
                  {!free && <Mono className="text-[11px]">{price}</Mono>}
                </Button>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
