"use client";

import {
  ArrowCounterClockwise,
  ArrowUUpLeft,
  Check,
  Cpu,
  Fan,
  HardDrives,
  Snowflake,
  Thermometer,
  Warning,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { Switch } from "@/components/ui/switch";
import { BALANCE } from "@/data/balance";
import { getGpuTier, GPU_TIERS } from "@/data/gpus";
import { AllocationSlider } from "@/components/training/AllocationSlider";
import { getMetrics, type GpuTierId } from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const EPS = 1e-9;

function fmtKW(value: number): string {
  return formatNumber(value, 2).replace(/0$/, "");
}

function fmtCompute(value: number): string {
  return formatNumber(value, 1);
}

function gpuName(tierId: GpuTierId): string {
  return t(`gpu.${tierId}.name` as MessageKey);
}

function thermalBarPercent(tempC: number): number {
  return Math.min(100, Math.max(0, ((tempC - 20) / (110 - 20)) * 100));
}

export function HqPanel() {
  const game = useGameStore((state) => state.game);
  const buyGpu = useGameStore((state) => state.buyGpu);
  const installGpu = useGameStore((state) => state.installGpu);
  const uninstallGpu = useGameStore((state) => state.uninstallGpu);
  const toggleGpu = useGameStore((state) => state.toggleGpu);
  const upgradePower = useGameStore((state) => state.upgradePower);
  const upgradeCooling = useGameStore((state) => state.upgradeCooling);
  const setBreaker = useGameStore((state) => state.setBreaker);
  const setResetDialogOpen = useGameStore((state) => state.setResetDialogOpen);

  if (!game) return null;

  const metrics = getMetrics(game);
  const rack = game.rack;
  const city = metrics.city;
  const rackFull = rack.gpus.length >= BALANCE.gpuSlots;
  const powerOver = metrics.totalKW > metrics.powerCapacityKW + EPS;
  const powerPct = Math.min(
    100,
    (metrics.totalKW / metrics.powerCapacityKW) * 100,
  );
  const tempPct = thermalBarPercent(metrics.temperatureC);
  const breakerOn = rack.breakerOn && !rack.breakerTripped;
  const canUpgradePower =
    rack.powerCapacityKW < BALANCE.power.upgradedCapacityKW - EPS;
  const canAffordPower = game.cash + EPS >= BALANCE.power.upgradeCost;
  const canAffordCooling = game.cash + EPS >= BALANCE.cooling.cracCost;
  const pricePower = formatMoney(BALANCE.power.upgradeCost);
  const priceCrac = formatMoney(BALANCE.cooling.cracCost);

  let breakerHint = "";
  if (rack.breakerTripped) {
    breakerHint = metrics.canResetBreaker
      ? t("hq.breaker.readyHint")
      : powerOver
        ? t("hq.breaker.tripHint")
        : t("hq.breaker.unsafeHint");
  } else if (!rack.breakerOn) {
    breakerHint = metrics.canResetBreaker
      ? t("hq.breaker.readyHint")
      : t("hq.breaker.unsafeHint");
  }

  const breakerStatus = rack.breakerTripped
    ? t("hq.breaker.tripped")
    : breakerOn
      ? t("hq.breaker.on")
      : t("hq.breaker.off");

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

      <section className="surface p-3">
        <AllocationSlider />
      </section>

      {/* Rack */}
      <section className="surface p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-semibold">{t("hq.rack.title")}</h3>
          <div className="text-right">
            <Mono
              className={cn(
                "block text-xs font-medium",
                metrics.effectiveCompute <= EPS ? "text-red-400" : "text-foreground",
              )}
            >
              {t("hq.rack.computeSummary", {
                value: fmtCompute(metrics.effectiveCompute),
              })}
            </Mono>
            {Math.abs(metrics.rawCompute - metrics.effectiveCompute) > EPS && (
              <Mono className="block text-[10px] text-red-400">
                {t("hq.rack.computeRaw", { value: fmtCompute(metrics.rawCompute) })}
              </Mono>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {Array.from({ length: BALANCE.gpuSlots }, (_, slot) => {
            const gpu = rack.gpus.find((item) => item.slot === slot);
            if (!gpu) {
              return (
                <div
                  key={slot}
                  className="flex h-[56px] items-center gap-2.5 rounded-md border border-dashed border-border bg-background/40 px-3"
                >
                  <span className="h-8 w-1 shrink-0 rounded-full bg-muted" />
                  <div className="min-w-0">
                    <Mono className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                      {t("hq.rack.slot", { n: slot + 1 })}
                    </Mono>
                    <p className="truncate text-xs text-muted-foreground">
                      {t("hq.rack.empty")}
                    </p>
                  </div>
                </div>
              );
            }

            const tier = getGpuTier(gpu.tier);
            const name = gpuName(gpu.tier);
            return (
              <div
                key={gpu.id}
                className={cn(
                  "flex h-[56px] items-center gap-2.5 rounded-md border border-border bg-background px-3",
                  !gpu.enabled && "opacity-60",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-8 w-1 shrink-0 rounded-full",
                    gpu.enabled ? "bg-primary" : "bg-border",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <Mono className="shrink-0 text-[10px] uppercase tracking-wider text-muted-foreground">
                      {t("hq.rack.slot", { n: slot + 1 })}
                    </Mono>
                    <span className="truncate text-xs font-medium">{name}</span>
                  </div>
                  <Mono className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {t("hq.rack.specs", {
                      compute: fmtCompute(tier.compute),
                      kw: fmtKW(tier.kw),
                    })}
                  </Mono>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Switch
                    checked={gpu.enabled}
                    onCheckedChange={() => toggleGpu(gpu.id)}
                    aria-label={t("hq.rack.toggleAria", {
                      state: gpu.enabled ? t("hq.rack.toggleOff") : t("hq.rack.toggleOn"),
                      gpu: name,
                      slot: slot + 1,
                    })}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => uninstallGpu(gpu.id)}
                    aria-label={t("hq.rack.uninstallAria", { gpu: name, slot: slot + 1 })}
                    title={t("hq.rack.uninstall")}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <ArrowUUpLeft size={15} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 border-t border-border pt-3">
          <p className="text-xs font-medium">{t("hq.rack.inventory")}</p>
          {rack.inventory.length === 0 ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t("hq.rack.inventoryEmpty")}
            </p>
          ) : (
            <div className="mt-2 flex flex-col gap-1.5">
              {rack.inventory.map((tierId, index) => {
                const tier = getGpuTier(tierId);
                const name = gpuName(tierId);
                return (
                  <div
                    key={`${tierId}-${index}`}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {tierId === "t2" ? (
                        <HardDrives size={16} className="shrink-0 text-muted-foreground" />
                      ) : (
                        <Cpu size={16} className="shrink-0 text-muted-foreground" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">{name}</p>
                        <Mono className="block truncate text-[10px] text-muted-foreground">
                          {t("hq.rack.specs", {
                            compute: fmtCompute(tier.compute),
                            kw: fmtKW(tier.kw),
                          })}
                        </Mono>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={rackFull}
                      onClick={() => installGpu(index)}
                      data-tutorial={index === 0 ? "install-gpu" : undefined}
                      aria-label={t("hq.rack.installAria", { gpu: name })}
                      className="shrink-0"
                    >
                      {t("hq.rack.install")}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
          {rackFull && rack.inventory.length > 0 && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              {t("hq.rack.rackFull")}
            </p>
          )}
        </div>
      </section>

      {/* Power and heat */}
      <section className="surface flex flex-col gap-4 p-4">
        <h3 className="text-sm font-semibold">{t("hq.powerHeat.title")}</h3>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs text-muted-foreground">{t("hq.power.title")}</span>
            <Mono
              className={cn(
                "text-xs font-medium",
                powerOver || rack.breakerTripped ? "text-red-400" : "text-foreground",
              )}
            >
              {t("hq.power.value", {
                load: fmtKW(metrics.totalKW),
                capacity: fmtKW(metrics.powerCapacityKW),
              })}
            </Mono>
          </div>
          <div
            role="progressbar"
            aria-label={t("hq.power.barAria", {
              load: fmtKW(metrics.totalKW),
              capacity: fmtKW(metrics.powerCapacityKW),
            })}
            aria-valuemin={0}
            aria-valuemax={Math.round(metrics.powerCapacityKW * 100)}
            aria-valuenow={Math.round(metrics.totalKW * 100)}
            className="mt-1.5 h-2 w-full overflow-hidden rounded-[3px] border border-border bg-background"
          >
            <div
              className={cn(
                "h-full transition-[width] duration-300",
                powerOver ? "bg-red-500" : "bg-primary",
              )}
              style={{ width: `${powerPct}%` }}
            />
          </div>
          {powerOver && (
            <p className="mt-1.5 text-[11px] text-red-400">{t("hq.power.over")}</p>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Thermometer size={14} />
              {t("hq.heat.title")}
            </span>
            <Mono
              className={cn(
                "text-xs font-medium",
                metrics.overheated ? "text-red-400" : "text-foreground",
              )}
            >
              {t("hq.heat.value", { temp: formatNumber(metrics.temperatureC, 1) })}
            </Mono>
          </div>
          <div
            role="progressbar"
            aria-label={t("hq.heat.barAria", {
              temp: formatNumber(metrics.temperatureC, 1),
            })}
            aria-valuemin={20}
            aria-valuemax={110}
            aria-valuenow={Math.round(metrics.temperatureC)}
            className="relative mt-1.5 h-2 w-full overflow-hidden rounded-[3px] border border-border bg-background"
          >
            <div
              className={cn(
                "h-full transition-[width] duration-300",
                metrics.overheated ? "bg-red-500" : "bg-primary",
              )}
              style={{ width: `${tempPct}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-[#f4f4f5]/35"
              style={{ left: `${thermalBarPercent(BALANCE.heat.throttleAboveC)}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-red-400/80"
              style={{ left: `${thermalBarPercent(BALANCE.heat.shutdownAtC)}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {t("hq.heat.thresholds")}
          </p>
          {metrics.shutdown ? (
            <p className="mt-1.5 flex items-start gap-1.5 rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-red-300">
              <Warning size={14} weight="fill" className="mt-0.5 shrink-0" />
              <span>{t("hq.heat.shutdown")}</span>
            </p>
          ) : metrics.overheated ? (
            <p className="mt-1.5 flex items-start gap-1.5 rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-red-300">
              <Warning size={14} weight="fill" className="mt-0.5 shrink-0" />
              <span>{t("hq.heat.throttled")}</span>
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {t("hq.heat.cool")}
            </p>
          )}
        </div>

        <div
          className="flex items-start justify-between gap-3 border-t border-border pt-3"
          data-tutorial="breaker-switch"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium">{t("hq.breaker.title")}</span>
              <span
                className={cn(
                  "rounded-sm px-1.5 py-0.5 text-[10px] font-medium uppercase leading-none tracking-wider",
                  rack.breakerTripped
                    ? "bg-red-500/15 text-red-400"
                    : breakerOn
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {breakerStatus}
              </span>
            </div>
            {breakerHint && (
              <p
                className={cn(
                  "mt-1 text-[11px] leading-relaxed",
                  rack.breakerTripped || !breakerOn
                    ? rack.breakerTripped && powerOver
                      ? "text-red-300"
                      : "text-muted-foreground"
                    : "text-muted-foreground",
                )}
              >
                {breakerHint}
              </p>
            )}
          </div>
          <Switch
            checked={breakerOn}
            onCheckedChange={(checked) => setBreaker(checked)}
            disabled={!breakerOn && !metrics.canResetBreaker}
            aria-label={t("hq.breaker.aria")}
            className="mt-0.5"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {/* Cooling */}
          <div
            data-tutorial="cooling-card"
            className={cn(
              "flex flex-col gap-2.5 rounded-md border bg-background p-3",
              metrics.overheated ? "border-red-500/50" : "border-border",
            )}
          >
            <div className="flex items-start gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-card">
                {rack.cooling === "crac" ? (
                  <Snowflake size={16} className="text-primary" />
                ) : (
                  <Fan size={16} className="text-muted-foreground" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium">
                  {rack.cooling === "crac"
                    ? t("hq.cooling.crac")
                    : t("hq.cooling.fan")}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {rack.cooling === "crac"
                    ? t("hq.cooling.cracMeta")
                    : t("hq.cooling.fanMeta")}
                </p>
              </div>
            </div>
            {rack.cooling === "crac" ? (
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
                <Check size={13} weight="bold" />
                {t("hq.cooling.installed")}
              </p>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canAffordCooling}
                onClick={upgradeCooling}
                aria-label={t("hq.cooling.buyAria", { price: priceCrac })}
                className="mt-auto w-full justify-between"
              >
                <span>{t("hq.cooling.upgrade")}</span>
                <Mono>{priceCrac}</Mono>
              </Button>
            )}
          </div>

          {/* Power upgrade */}
          <div className="flex flex-col gap-2.5 rounded-md border border-border bg-background p-3">
            <div className="flex items-start gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-card">
                <Cpu size={16} className="text-muted-foreground" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium">{t("hq.powerUpgrade.title")}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {t("hq.powerUpgrade.meta")}
                </p>
              </div>
            </div>
            {canUpgradePower ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canAffordPower}
                onClick={upgradePower}
                aria-label={t("hq.powerUpgrade.buyAria", { price: pricePower })}
                className="mt-auto w-full justify-between"
              >
                <span>{t("hq.powerUpgrade.button")}</span>
                <Mono>{pricePower}</Mono>
              </Button>
            ) : (
              <p className="mt-auto flex items-center gap-1.5 text-[11px] font-medium text-primary">
                <Check size={13} weight="bold" />
                {t("hq.powerUpgrade.done")}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* GPU shop */}
      <section className="surface p-4" data-tutorial="gpu-shop">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="text-sm font-semibold">{t("hq.shop.title")}</h3>
          <Mono className="text-[11px] text-muted-foreground">
            {t("hq.shop.ownedCount", {
              installed: rack.gpus.length,
              slots: BALANCE.gpuSlots,
              inventory: rack.inventory.length,
            })}
          </Mono>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{t("hq.shop.desc")}</p>

        <div className="mt-3 flex flex-col gap-2">
          {GPU_TIERS.map((tier) => {
            const name = gpuName(tier.id);
            const price = formatMoney(tier.price);
            const affordable = game.cash + EPS >= tier.price;
            return (
              <div
                key={tier.id}
                className="flex items-center gap-3 rounded-md border border-border bg-background p-3"
              >
                <span className="hidden size-9 shrink-0 items-center justify-center rounded-md border border-border bg-card sm:flex">
                  {tier.id === "t2" ? (
                    <HardDrives size={18} className="text-muted-foreground" />
                  ) : (
                    <Cpu size={18} className="text-muted-foreground" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{name}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                    {t(`gpu.${tier.id}.tag` as MessageKey)}
                  </p>
                  <Mono className="mt-1 block text-[11px] text-muted-foreground">
                    {t("hq.shop.specs", {
                      compute: fmtCompute(tier.compute),
                      kw: fmtKW(tier.kw),
                    })}
                  </Mono>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Mono
                    className={cn(
                      "text-xs font-medium",
                      affordable ? "text-foreground" : "text-red-400",
                    )}
                  >
                    {price}
                  </Mono>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!affordable}
                    onClick={() => buyGpu(tier.id)}
                    aria-label={t("hq.shop.buyAria", { gpu: name, price })}
                  >
                    {t("hq.shop.buy")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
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
