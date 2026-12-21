"use client";

import { Buildings, MapPin, X } from "@phosphor-icons/react";
import { RackSection } from "@/components/hq/RackSection";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import {
  getDataCenterPurchaseCost,
  getDataCenterRackInfo,
  getRegionStatuses,
} from "@/game";
import { t } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const EPS = 1e-9;

function Stat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <Mono className="mt-0.5 block truncate text-xs font-medium">{value}</Mono>
    </div>
  );
}

export function RegionPanel() {
  const game = useGameStore((state) => state.game);
  const selectedRegionId = useGameStore((state) => state.selectedRegionId);
  const selectRegion = useGameStore((state) => state.selectRegion);
  const buyDataCenter = useGameStore((state) => state.buyDataCenter);

  if (!game || !selectedRegionId) return null;
  const status = getRegionStatuses(game).find(
    (item) => item.region.id === selectedRegionId,
  );
  if (!status) return null;

  const { region, city } = status;
  const regionName = t(`continent.${region.id}`);
  const cost = getDataCenterPurchaseCost();
  const price = formatMoney(cost);
  const affordable = game.cash + EPS >= cost;
  const rackInfo =
    region.dataCenter !== null && !status.isHome
      ? getDataCenterRackInfo(game, region.dataCenter)
      : null;
  const regionStatusLabel = status.isHome
    ? t("map.regionStatus.hq")
    : status.hasDataCenter
      ? t("map.regionStatus.owned")
      : status.hasRivalDataCenter
        ? t("map.regionStatus.rival")
        : t("map.regionStatus.buy");

  return (
    <section
      className="absolute inset-x-2 bottom-2 z-20 max-h-[62%] overflow-y-auto rounded-lg border border-border bg-card p-3.5 shadow-none sm:inset-x-auto sm:bottom-auto sm:right-3 sm:top-16 sm:w-[320px] sm:max-h-[calc(100%-5rem)]"
      aria-label={t("region.title")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            <MapPin size={12} weight="fill" />
            {t("region.title")} · {regionStatusLabel}
          </p>
          <h3 className="mt-1 text-base font-semibold leading-tight">
            {regionName}
          </h3>
          <p className="text-[11px] text-muted-foreground">{city.name}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => selectRegion(null)}
          aria-label={t("region.close")}
          className="-mr-1 -mt-1 shrink-0 text-muted-foreground hover:text-foreground"
        >
          <X size={15} />
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider",
            status.red
              ? "bg-red-500/15 text-red-400"
              : "bg-primary/15 text-primary",
          )}
        >
          {status.red ? t("region.status.red") : t("region.status.green")}
        </span>
        <Mono
          className={cn(
            "text-[11px]",
            status.red ? "text-red-300" : "text-muted-foreground",
          )}
        >
          {t("region.latencyValue", { ms: status.latencyMs })}
        </Mono>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
        <Stat
          label={t("region.tariff")}
          value={formatNumber(city.tariff, 2)}
        />
        <Stat
          label={t("region.ambient")}
          value={formatNumber(city.ambientC, 0)}
        />
        <Stat
          label={t("region.market")}
          value={formatNumber(city.market, 1)}
        />
        <Stat
          label={t("region.users")}
          value={formatNumber(Math.floor(status.users), 0)}
        />
        <Stat
          label={t("region.demand")}
          value={formatNumber(status.demand, 2)}
        />
        <Stat
          label={t("region.capacity")}
          value={formatNumber(status.capacity, 2)}
        />
      </div>

      {status.isHome ? (
        <p className="mt-3 rounded-md border border-border bg-background px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          {t("region.homeNote")}
        </p>
      ) : status.hasDataCenter ? (
        <div className="mt-3 rounded-md border border-primary/40 bg-primary/10 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Buildings size={14} weight="fill" />
            {t("region.bought")}
          </p>
          {status.hasRivalDataCenter && (
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
              {t("rival.openDc.answered")}
            </p>
          )}
          {rackInfo && (
            <Mono className="mt-1.5 block text-[10px] text-muted-foreground">
              {t("region.rackSummary", {
                compute: formatNumber(rackInfo.compute, 1),
                kw: formatNumber(rackInfo.kw, 2),
                temp: formatNumber(rackInfo.temperatureC, 0),
              })}
            </Mono>
          )}
          {status.red && (
            <p className="mt-1.5 text-[11px] leading-snug text-red-300">
              {t("region.redOverload")}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3 rounded-md border border-border bg-background px-3 py-2.5">
          {status.hasRivalDataCenter && (
            <p className="mb-1.5 text-[11px] font-medium leading-relaxed text-red-300">
              {t("region.rivalNote")}
            </p>
          )}
          <p className="text-[11px] leading-relaxed text-red-300">
            {t("region.redNote")}
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            {t("region.benefit")}
          </p>
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            {t("region.costNote")}
          </p>
          <Button
            type="button"
            size="sm"
            className="mt-3 w-full justify-between"
            disabled={!affordable}
            onClick={() => buyDataCenter(region.id)}
            aria-label={t("region.buyAria", { region: regionName, price })}
          >
            <span>{t("region.buy")}</span>
            <Mono>{price}</Mono>
          </Button>
          {!affordable && (
            <p className="mt-1.5 text-[11px] leading-snug text-red-300">
              {t("region.noCash", { price })}
            </p>
          )}
        </div>
      )}

      {!status.isHome && region.dataCenter !== null && (
        <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
          <RackSection dcId={region.id} />
        </div>
      )}
    </section>
  );
}
