"use client";

import { Check } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { Progress } from "@/components/ui/progress";
import { DATASETS, type Dataset } from "@/data/datasets";
import { isDatasetOwned } from "@/game";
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

  if (!game) return null;

  return (
    <div className="flex flex-col gap-3">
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
