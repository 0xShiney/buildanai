"use client";

import {
  BlockingDialogContent,
  DialogEyebrow,
} from "@/components/ui/blocking-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Mono } from "@/components/ui/mono";
import { getCompetitor } from "@/data/competitors";
import { RIVALS } from "@/data/m3";
import {
  getOpenWeightsWave,
  getPriceWar,
  hasDataCenter,
  type NewsItem,
} from "@/game";
import { getNewsText } from "@/components/rivals/NewsFeed";
import { t, type MessageKey } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { useGameStore } from "@/store/useGameStore";

function RivalShell({
  title,
  desc,
  children,
  onClose,
}: {
  title: string;
  desc: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <BlockingDialogContent>
        <div className="p-5 sm:p-6">
          <DialogEyebrow>{t("rival.dialog.eyebrow")}</DialogEyebrow>
          <DialogTitle className="mt-2 text-lg font-semibold leading-tight tracking-tight">
            {title}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {desc}
          </DialogDescription>
          {children}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="bg-background"
            >
              {t("rival.close")}
            </Button>
          </div>
        </div>
      </BlockingDialogContent>
    </Dialog>
  );
}

function ReleaseContent({ item }: { item: NewsItem }) {
  const closeNews = useGameStore((state) => state.closeNews);
  const togglePanel = useGameStore((state) => state.togglePanel);
  const activePanel = useGameStore((state) => state.activePanel);
  const lab = getCompetitor(item.labId ?? "")?.name ?? item.labId ?? "";
  const score = formatNumber(Number(item.params?.score ?? 0), 1);

  return (
    <RivalShell
      title={t("rival.release.title", { lab })}
      desc={t("rival.release.desc", { lab, score })}
      onClose={closeNews}
    >
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={closeNews}
          className="bg-background"
        >
          {t("rival.release.ride")}
        </Button>
        <Button
          type="button"
          onClick={() => {
            closeNews();
            if (activePanel !== "training") togglePanel("training");
          }}
        >
          {t("rival.release.openTraining")}
        </Button>
      </div>
    </RivalShell>
  );
}

function PriceCutContent({ item }: { item: NewsItem }) {
  const game = useGameStore((state) => state.game);
  const closeNews = useGameStore((state) => state.closeNews);
  const matchPriceWar = useGameStore((state) => state.matchPriceWar);
  if (!game) return null;

  const lab = getCompetitor(item.labId ?? "")?.name ?? item.labId ?? "";
  const war = getPriceWar(game, item.refId);
  const segment = war?.segment ?? String(item.params?.segment ?? "plus");
  const plan = t(`rival.plan.${segment}` as MessageKey);
  const active = Boolean(war && war.daysLeft > 0);
  const pct = Math.round((war?.cutPct ?? RIVALS.priceCut.conversionLoss) * 100);
  const days = war?.daysLeft ?? 0;

  return (
    <RivalShell
      title={t("rival.price.title", { lab, plan })}
      desc={t("rival.price.desc", {
        lab,
        plan,
        pct,
        days: RIVALS.priceCut.days,
      })}
      onClose={closeNews}
    >
      {!active ? (
        <p className="mt-4 rounded-md border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
          {t("rival.price.expired")}
        </p>
      ) : (
        <>
          <Mono className="mt-4 block text-[11px] text-muted-foreground">
            {t("rival.contract", { days })}
          </Mono>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {war?.matched
              ? t("rival.price.matched", { days })
              : t("rival.price.held", { days })}
          </p>
          {!war?.matched && (
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={closeNews}
                className="bg-background"
              >
                {t("rival.price.hold")}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (war) matchPriceWar(war.id);
                }}
              >
                {t("rival.price.match", { pct, days: RIVALS.priceCut.days })}
              </Button>
            </div>
          )}
        </>
      )}
    </RivalShell>
  );
}

function OpenDcContent({ item }: { item: NewsItem }) {
  const game = useGameStore((state) => state.game);
  const closeNews = useGameStore((state) => state.closeNews);
  const setMapLayer = useGameStore((state) => state.setMapLayer);
  const selectRegion = useGameStore((state) => state.selectRegion);
  if (!game) return null;

  const lab = getCompetitor(item.labId ?? "")?.name ?? item.labId ?? "";
  const regionId = item.regionId ?? "asia";
  const regionName = t(`continent.${regionId}` as MessageKey);
  const answered = hasDataCenter(game, regionId);

  return (
    <RivalShell
      title={t("rival.openDc.title", { lab, region: regionName })}
      desc={t("rival.openDc.desc", { region: regionName })}
      onClose={closeNews}
    >
      <div className="mt-4 rounded-md border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
        {t("region.market")} · {regionName}
      </div>
      {answered ? (
        <p className="mt-3 text-xs leading-relaxed text-primary">
          {t("rival.openDc.answered")}
        </p>
      ) : (
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={closeNews}
            className="bg-background"
          >
            {t("rival.openDc.ignore")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setMapLayer("dc");
              selectRegion(regionId);
              closeNews();
            }}
          >
            {t("rival.openDc.open")}
          </Button>
        </div>
      )}
    </RivalShell>
  );
}

function OpenWeightsContent({ item }: { item: NewsItem }) {
  const game = useGameStore((state) => state.game);
  const closeNews = useGameStore((state) => state.closeNews);
  const shipOpenWeights = useGameStore((state) => state.shipOpenWeights);
  if (!game) return null;

  const lab = getCompetitor(item.labId ?? "")?.name ?? item.labId ?? "";
  const wave = getOpenWeightsWave(game, item.refId);
  const active = Boolean(wave && wave.daysLeft > 0);
  const pct = Math.round(
    (wave?.growthPenalty ?? RIVALS.openWeights.freeGrowthPenalty) * 100,
  );
  const days = wave?.daysLeft ?? 0;

  return (
    <RivalShell
      title={t("rival.weights.title", { lab })}
      desc={t("rival.weights.desc", { pct, days: RIVALS.openWeights.days })}
      onClose={closeNews}
    >
      {!active ? (
        <p className="mt-4 rounded-md border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
          {t("rival.weights.expired")}
        </p>
      ) : (
        <>
          <Mono className="mt-4 block text-[11px] text-muted-foreground">
            {t("rival.contract", { days })}
          </Mono>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={closeNews}
              className="bg-background"
            >
              {t("rival.weights.ride")}
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (wave) shipOpenWeights(wave.id);
                closeNews();
              }}
              className="h-auto whitespace-normal px-3 py-2 text-center leading-snug"
            >
              {t("rival.weights.ship")}
            </Button>
          </div>
        </>
      )}
    </RivalShell>
  );
}

const WORLD_TITLE: Record<string, MessageKey> = {
  chipShortage: "world.chip.title",
  exportControls: "world.export.title",
  heatWave: "world.heat.title",
  dataLawsuit: "world.lawsuit.title",
  gridOutage: "world.outage.title",
};

function WorldNewsContent({ item }: { item: NewsItem }) {
  const closeNews = useGameStore((state) => state.closeNews);
  const text = getNewsText(item);
  const titleKey = WORLD_TITLE[item.type];
  const title = titleKey
    ? t(titleKey)
    : item.type === "coup"
      ? t("news.coup")
      : t("news.world.eyebrow");
  return (
    <RivalShell title={title} desc={text} onClose={closeNews}>
      <div className="mt-5 flex justify-end">
        <Button type="button" onClick={closeNews}>
          {t("rival.close")}
        </Button>
      </div>
    </RivalShell>
  );
}

export function NewsDialog() {
  const game = useGameStore((state) => state.game);
  const newsDialogId = useGameStore((state) => state.newsDialogId);
  const closeNews = useGameStore((state) => state.closeNews);

  if (!game || !newsDialogId) return null;
  const item = game.news.find((news) => news.id === newsDialogId);
  if (!item) return null;

  switch (item.type) {
    case "release":
      return <ReleaseContent key={item.id} item={item} />;
    case "priceCut":
      return <PriceCutContent key={item.id} item={item} />;
    case "openDc":
      return <OpenDcContent key={item.id} item={item} />;
    case "openWeights":
      return <OpenWeightsContent key={item.id} item={item} />;
    case "poach": {
      const lab = getCompetitor(item.labId ?? "")?.name ?? item.labId ?? "";
      const role = String(item.params?.role ?? "researcher");
      return (
        <RivalShell
          key={item.id}
          title={t("rival.poach.title", {
            lab,
            role: t(`staff.role.${role}` as MessageKey),
          })}
          desc={t("rival.poach.gone")}
          onClose={closeNews}
        >
          <p className="mt-4 rounded-md border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
            {t("rival.poach.gone")}
          </p>
        </RivalShell>
      );
    }
    default:
      return <WorldNewsContent key={item.id} item={item} />;
  }
}
