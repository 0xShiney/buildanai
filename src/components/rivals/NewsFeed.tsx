"use client";

import { Newspaper } from "@phosphor-icons/react";
import { getCompetitor } from "@/data/competitors";
import { RIVALS } from "@/data/m3";
import { WORLD } from "@/data/m4";
import type { NewsItem } from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatGameDate, formatMoney, formatNumber } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

export function getNewsText(item: NewsItem): string {
  const lab = getCompetitor(item.labId ?? "")?.name ?? item.labId ?? "";
  const params = item.params ?? {};
  const region = (id: string | undefined) =>
    t(`continent.${id ?? "asia"}` as MessageKey);
  switch (item.type) {
    case "release": {
      const key: MessageKey =
        Number(params.passed) === 1 ? "news.release.passed" : "news.release";
      return t(key, { lab, score: formatNumber(Number(params.score ?? 0), 1) });
    }
    case "priceCut": {
      const segment = String(params.segment ?? "plus");
      return t("news.priceCut", {
        lab,
        plan: t(`rival.plan.${segment}` as MessageKey),
        pct: Math.round(RIVALS.priceCut.conversionLoss * 100),
        days: RIVALS.priceCut.days,
      });
    }
    case "openDc": {
      const region = String(item.regionId ?? "asia");
      return t("news.openDc", { lab, region: t(`continent.${region}` as MessageKey) });
    }
    case "poach": {
      const role = String(params.role ?? "researcher");
      return t("news.poach", {
        lab,
        role: t(`staff.role.${role}` as MessageKey),
      });
    }
    case "openWeights":
      return t("news.openWeights", {
        lab,
        pct: Math.round(RIVALS.openWeights.freeGrowthPenalty * 100),
        days: RIVALS.openWeights.days,
      });
    case "chipShortage":
      return t("news.world.chipShortage", {
        pct: Math.round((WORLD.chipShortage.priceMult - 1) * 100),
        days: Number(params.days ?? 0),
      });
    case "exportControls":
      return t("news.world.exportControls", {
        region: region(item.regionId),
        days: Number(params.days ?? 0),
      });
    case "heatWave":
      return t("news.world.heatWave", {
        bonus: Number(params.bonusC ?? WORLD.heatWave.bonusC),
        region: region(item.regionId),
        days: Number(params.days ?? 0),
      });
    case "dataLawsuit":
      return t("news.world.dataLawsuit", {
        fine: formatMoney(Number(params.fine ?? 0)),
      });
    case "gridOutage":
      return t("news.world.gridOutage", {
        region: region(item.regionId),
        days: Number(params.days ?? 0),
      });
    case "stage":
      return t("news.stage", {
        stage: t(`stage.${String(params.stage ?? "startup")}` as MessageKey),
      });
    case "ipo":
      return t("news.ipo", {
        amount: formatMoney(Number(params.amount ?? 0)),
      });
    case "ppa":
      return t("news.ppa");
    case "coup":
      return t("news.coup");
  }
  return item.type;
}

export function NewsFeed() {
  const game = useGameStore((state) => state.game);
  const openNews = useGameStore((state) => state.openNews);
  const locale = useGameStore((state) => state.locale);

  if (!game) return null;
  const items = [...game.news].reverse().slice(0, 8);

  return (
    <section
      className="flex min-h-0 flex-1 flex-col border-t border-border pt-3"
      data-tutorial="news-feed"
      aria-label={t("news.title")}
    >
      <p className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        <Newspaper size={13} className="text-primary" />
        {t("news.title")}
      </p>
      {items.length === 0 ? (
        <p className="mt-2 px-1 text-[11px] leading-relaxed text-muted-foreground">
          {t("news.empty")}
        </p>
      ) : (
        <div className="mt-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          {items.map((item) => {
            const text = getNewsText(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openNews(item.id)}
                aria-label={t("news.openAria", { text })}
                title={text}
                className="group flex w-full min-w-0 flex-col gap-0.5 rounded-md border border-transparent px-2 py-1.5 text-left outline-none transition-colors hover:border-border hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="truncate text-[11px] font-medium leading-snug text-foreground group-hover:text-primary">
                  {text}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                  {formatGameDate(item.day, locale)} · {t("news.hook")}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Compact one-line ticker for the mobile layout. */
export function MobileNewsTicker() {
  const game = useGameStore((state) => state.game);
  const openNews = useGameStore((state) => state.openNews);

  if (!game || game.news.length === 0) return null;
  const item = game.news[game.news.length - 1];
  const text = getNewsText(item);

  return (
    <button
      type="button"
      onClick={() => openNews(item.id)}
      aria-label={t("news.openAria", { text })}
      data-tutorial="news-feed"
      className="flex h-9 w-full min-w-0 shrink-0 items-center gap-2 border-t border-border bg-card px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
    >
      <Newspaper size={13} className="shrink-0 text-primary" />
      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-foreground">
        {text}
      </span>
      <span className="shrink-0 text-[9px] font-medium uppercase tracking-wider text-primary">
        {t("news.hook")}
      </span>
    </button>
  );
}
