"use client";

import { ArrowCounterClockwise, Atom, Cloud, Warning } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { PPA, WORLD } from "@/data/m4";
import { INBOX_ADDRESS } from "@/data/m5";
import { AllocationSlider } from "@/components/training/AllocationSlider";
import { getOwnedRawCompute, RackSection } from "./RackSection";
import {
  getCloudCap,
  getCloudDailyCost,
  getEffectiveCloudCompute,
  getMetrics,
  getPowerBill,
  getWorldEffectDays,
  isPpaAvailable,
} from "@/game";
import { t } from "@/i18n";
import { formatGameDate, formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const EPS = 1e-9;

function fmtCompute(value: number): string {
  return formatNumber(value, 1);
}

export function HqPanel() {
  const game = useGameStore((state) => state.game);
  const locale = useGameStore((state) => state.locale);
  const setResetDialogOpen = useGameStore((state) => state.setResetDialogOpen);
  const rentCloud = useGameStore((state) => state.rentCloud);
  const cancelCloud = useGameStore((state) => state.cancelCloud);
  const startPpa = useGameStore((state) => state.startPpa);

  if (!game) return null;

  const metrics = getMetrics(game);
  const cloudRented = getEffectiveCloudCompute(game);
  const cloudDailyCost = getCloudDailyCost(game);
  const cloudCap = getCloudCap(game);
  const ownedCompute = getOwnedRawCompute(game);
  const city = metrics.city;
  const worldDays = getWorldEffectDays(game);
  const worldBanners: { key: string; text: string }[] = [];
  if (worldDays.chipShortage > 0) {
    worldBanners.push({
      key: "chipShortage",
      text: t("world.chip.label", {
        pct: Math.round((WORLD.chipShortage.priceMult - 1) * 100),
        days: worldDays.chipShortage,
      }),
    });
  }
  if (worldDays.exportControls > 0) {
    worldBanners.push({
      key: "exportControls",
      text: t("world.export.label", { days: worldDays.exportControls }),
    });
  }
  if (worldDays.heatWave > 0) {
    worldBanners.push({
      key: "heatWave",
      text: t("world.heat.label", {
        bonus: WORLD.heatWave.bonusC,
        days: worldDays.heatWave,
      }),
    });
  }
  if (worldDays.outage > 0) {
    worldBanners.push({
      key: "outage",
      text: t("world.outage.label", { days: worldDays.outage }),
    });
  }
  const bill = getPowerBill(game);
  const ppaCost = formatMoney(PPA.cost);
  const ppaAvailable = isPpaAvailable(game);
  const ppaBuilding = game.ppaStatus === "building";
  const ppaActive = game.ppaStatus === "active";
  const ppaAffordable = game.cash + EPS >= PPA.cost;

  return (
    <div className="flex flex-col gap-4">
      {/* City trade-offs */}
      <div className="surface grid grid-cols-2 gap-x-3 gap-y-2.5 p-3 sm:grid-cols-4">
        {[
          {
            label: t("hq.rent"),
            value: t("hq.rentValue", { value: formatMoney(metrics.dailyRent) }),
          },
          {
            label: t("hq.tariff"),
            value: t("hq.tariffValue", { value: formatNumber(city.tariff, 2) }),
          },
          {
            label: t("hq.ambient"),
            value: t("hq.ambientValue", { value: formatNumber(city.ambientC, 0) }),
          },
          {
            label: t("hq.market"),
            value: t("hq.marketValue", { value: formatNumber(city.market, 1) }),
          },
        ].map((item) => (
          <div key={item.label} className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {item.label}
            </p>
            <Mono className="mt-0.5 block truncate text-xs font-medium">
              {item.value}
            </Mono>
          </div>
        ))}
      </div>

      <p className="surface flex items-center justify-between gap-3 px-3 py-2 text-[11px]">
        <span className="font-medium uppercase tracking-wider text-muted-foreground">
          {t("email.label")}
        </span>
        <Mono className="truncate text-foreground">
          {t("company.email", {
            email: `${INBOX_ADDRESS.contact}@${game.company.domain}`,
          })}
        </Mono>
      </p>

      {worldBanners.length > 0 && (
        <div className="flex flex-col gap-1.5" role="status">
          {worldBanners.map((banner) => (
            <p
              key={banner.key}
              className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] font-medium leading-snug text-amber-200"
            >
              <Warning size={13} className="shrink-0" />
              {banner.text}
            </p>
          ))}
        </div>
      )}

      <section className="surface p-3">
        <AllocationSlider />
      </section>

      <RackSection dcId="hq" tutorial />

      {/* Cloud rental */}
      <section className="surface p-4" data-tutorial="cloud-rental">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Cloud size={15} className="shrink-0 text-primary" />
              {t("hq.cloud.title")}
            </h3>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
              {t("hq.cloud.desc")}
            </p>
          </div>
          <Mono
            className={cn(
              "shrink-0 text-sm font-semibold",
              cloudRented > EPS || cloudDailyCost > EPS
                ? "text-foreground"
                : "text-muted-foreground",
            )}
          >
            {t("hq.cloud.cost", {
              value: formatMoney(cloudDailyCost, { decimals: 2 }),
            })}
          </Mono>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2.5">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("hq.cloud.owned")}
            </p>
            <Mono className="mt-0.5 block truncate text-xs font-medium">
              {fmtCompute(ownedCompute)}
            </Mono>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("hq.cloud.rented")}
            </p>
            <Mono className="mt-0.5 block truncate text-xs font-medium text-primary">
              {fmtCompute(cloudRented)}
            </Mono>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("hq.cloud.cap")}
            </p>
            <Mono className="mt-0.5 block truncate text-xs font-medium">
              {fmtCompute(cloudCap)}
            </Mono>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Button
            type="button"
            size="sm"
            disabled={cloudRented >= cloudCap - EPS}
            onClick={() => rentCloud(1)}
            aria-label={t("hq.cloud.rentAria")}
          >
            {t("hq.cloud.rent")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={cloudRented <= EPS}
            onClick={() => cancelCloud(1)}
            className="bg-background"
          >
            {t("hq.cloud.cancel")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={cloudRented <= EPS}
            onClick={() => cancelCloud()}
            className="bg-background"
          >
            {t("hq.cloud.cancelAll")}
          </Button>
        </div>

        {cloudRented >= cloudCap - EPS && cloudCap > EPS && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {t("hq.cloud.full")}
          </p>
        )}
        {cloudRented <= EPS && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {t("hq.cloud.none")}
          </p>
        )}
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          {t("hq.cloud.costNote")}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          {t("hq.cloud.latencyNote")}
        </p>
      </section>

      {/* Nuclear PPA: unlocks at Frontier, cuts power tariff × 0.3 after 90 days. */}
      <section className="surface p-4" data-tutorial="ppa-card">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Atom size={15} className="shrink-0 text-primary" />
              {t("ppa.title")}
            </h3>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
              {ppaActive
                ? t("ppa.active")
                : ppaBuilding
                  ? t("ppa.building", {
                      date: formatGameDate(game.ppaReadyDay ?? game.day, locale),
                    })
                  : t("ppa.desc", {
                      cost: ppaCost,
                      days: PPA.buildDays,
                      factor: formatNumber(PPA.tariffFactor, 1),
                    })}
            </p>
          </div>
          {ppaActive && (
            <Mono className="shrink-0 rounded border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">
              {t("ppa.badge")}
            </Mono>
          )}
        </div>
        {!ppaActive && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {t("ppa.bill", {
              current: formatMoney(bill.current, { decimals: 2 }),
              after: formatMoney(bill.withPpa, { decimals: 2 }),
            })}
          </p>
        )}
        {game.ppaStatus === "none" && ppaAvailable ? (
          <div className="mt-3 flex flex-col gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={!ppaAffordable}
              onClick={startPpa}
              className="w-full justify-between"
            >
              <span>{t("ppa.start", { cost: ppaCost })}</span>
              <Mono>{ppaCost}</Mono>
            </Button>
            {!ppaAffordable && (
              <p className="text-[11px] text-red-400">
                {t("ppa.needCash", { cost: ppaCost })}
              </p>
            )}
          </div>
        ) : game.ppaStatus === "none" ? (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {t("ppa.locked")}
          </p>
        ) : null}
      </section>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setResetDialogOpen(true)}
        className="w-full justify-center text-muted-foreground hover:text-foreground"
      >
        <ArrowCounterClockwise size={15} />
        {t("hq.reset")}
      </Button>
    </div>
  );
}
