"use client";

import {
  EnvelopeSimple,
  HandCoins,
  Megaphone,
  Pause,
  Play,
  UsersThree,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  getDeclinedOffers,
  getGrowthMultiplier,
  getMetrics,
  getOfferDaysLeft,
  getUnreadInboxCount,
  isHypeBubble,
  type Metrics,
  type Speed,
} from "@/game";
import { useTweenedNumber } from "@/hooks/useTweenedNumber";
import { t, type MessageKey } from "@/i18n";
import { formatGameDate, formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";
import { UtilizationBar } from "./UtilizationBar";

const SPEEDS: readonly Speed[] = [1, 2, 4];

function runwayText(metrics: Metrics): string {
  if (!Number.isFinite(metrics.runwayDays)) return t("common.unitInfinite");
  return t("common.unitDaysShort", {
    n: Math.max(0, Math.floor(metrics.runwayDays)),
  });
}

function runwayDanger(metrics: Metrics): boolean {
  return Number.isFinite(metrics.runwayDays) && metrics.runwayDays < 30;
}

function StatValue({
  children,
  danger,
  className,
}: {
  children: ReactNode;
  danger?: boolean;
  className?: string;
}) {
  return (
    <Mono
      className={cn(
        "block truncate text-[14px] font-medium leading-tight tabular-nums md:text-[15px]",
        danger ? "text-red-400" : "text-foreground",
        className,
      )}
    >
      {children}
    </Mono>
  );
}

function StatLabel({ children }: { children: ReactNode }) {
  return (
    <span className="block truncate text-[9px] font-medium uppercase leading-none tracking-[0.12em] text-muted-foreground md:text-[10px]">
      {children}
    </span>
  );
}

interface SpeedControlProps {
  speed: Speed;
  paused: boolean;
  onSetSpeed: (speed: Speed) => void;
  onTogglePause: () => void;
  compact?: boolean;
}

function SpeedControl({
  speed,
  paused,
  onSetSpeed,
  onTogglePause,
  compact = false,
}: SpeedControlProps) {
  const pauseLabel = paused ? t("hud.resume") : t("hud.pause");
  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-md border border-border bg-background p-0.5",
      )}
      role="group"
      aria-label={t("hud.speed")}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className={cn(
              compact ? "size-6" : "size-7",
              paused &&
                "bg-primary text-primary-foreground hover:bg-primary/85 hover:text-primary-foreground",
            )}
            aria-label={pauseLabel}
            aria-pressed={paused}
            onClick={onTogglePause}
          >
            {paused ? (
              <Play size={13} weight="fill" />
            ) : (
              <Pause size={13} weight="fill" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {pauseLabel} · {t("hud.spaceHint")}
        </TooltipContent>
      </Tooltip>

      {SPEEDS.map((value) => {
        const active = !paused && speed === value;
        const label = t(`hud.speed.x${value}` as "hud.speed.x1" | "hud.speed.x2" | "hud.speed.x4");
        return (
          <Button
            key={value}
            type="button"
            variant="ghost"
            size="xs"
            aria-label={t("hud.speedAria", { speed: label })}
            aria-pressed={active}
            onClick={() => onSetSpeed(value)}
            className={cn(
              "font-mono text-[11px] tabular-nums",
              compact ? "h-6 w-7 px-0" : "h-7 w-8 px-0",
              active &&
                "bg-primary text-primary-foreground hover:bg-primary/85 hover:text-primary-foreground",
            )}
          >
            {label}
          </Button>
        );
      })}
    </div>
  );
}

export function Hud() {
  const game = useGameStore((state) => state.game);
  const speed = useGameStore((state) => state.speed);
  const paused = useGameStore((state) => state.paused);
  const setSpeed = useGameStore((state) => state.setSpeed);
  const togglePause = useGameStore((state) => state.togglePause);
  const openFundingOffer = useGameStore((state) => state.openFundingOffer);
  const togglePanel = useGameStore((state) => state.togglePanel);
  const locale = useGameStore((state) => state.locale);

  // Tween HUD numbers (~300 ms). Hooks run before the early return.
  const tweenUsers = useTweenedNumber(game ? game.users : 0);
  const tweenCash = useTweenedNumber(game ? game.cash : 0);
  const tweenNet = useTweenedNumber(game ? getMetrics(game).netPerDay : 0);

  if (!game) return null;

  const metrics = getMetrics(game);
  const city = metrics.city;
  const runway = runwayText(metrics);
  const lowRunway = runwayDanger(metrics);
  const netText = t("hud.netValue", {
    value: formatMoney(tweenNet, { decimals: 2 }),
  });
  const computeDanger =
    metrics.shutdown || !metrics.breakerOk || metrics.throttled;
  const computeText = formatNumber(metrics.effectiveCompute, 1);
  const usersText = formatNumber(Math.floor(tweenUsers), 0);
  const cashText = formatMoney(tweenCash, { decimals: 0 });
  const dateText = t("hud.date", { date: formatGameDate(game.day, locale) });
  const unread = getUnreadInboxCount(game);
  const inboxButton = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => togglePanel("inbox")}
          aria-label={t("hud.inboxAria", { count: unread })}
          className="relative h-7 gap-1.5 border-border px-2 text-[11px] text-foreground hover:border-primary hover:bg-primary/10"
        >
          <EnvelopeSimple size={14} className={unread > 0 ? "text-primary" : "text-muted-foreground"} />
          {unread > 0 && (
            <Mono className="text-[11px] font-semibold text-primary">{unread}</Mono>
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {t("hud.inboxAria", { count: unread })}
      </TooltipContent>
    </Tooltip>
  );
  const parked = getDeclinedOffers(game)[0];
  const parkedDays = parked ? getOfferDaysLeft(game, parked) : 0;

  const burnTitle = t("hud.burnTitle", {
    payroll: formatMoney(metrics.payrollCost, { decimals: 0 }),
    cloud: formatMoney(metrics.cloudCost, { decimals: 0 }),
  });
  const hasPayroll = metrics.payrollCost > 1e-9;

  const growthMult = getGrowthMultiplier(game);
  const bubble = isHypeBubble(game);
  const disappointmentDays = game.disappointment.daysLeft;
  const hypeTitle = t("hud.hypeTitle", {
    hype: Math.floor(game.hype),
    mult: formatNumber(growthMult, 2),
  });
  const hypeAria =
    disappointmentDays > 0
      ? `${hypeTitle}. ${t("hud.disappointmentAria", {
          pct: Math.round(game.disappointment.churn * 100),
          days: disappointmentDays,
        })}`
      : hypeTitle;

  const announcement = game.announcement;
  const announcementDays = announcement
    ? announcement.promisedDay - game.day
    : 0;
  const announcementName = announcement
    ? t(`training.model.${announcement.modelId}.name` as MessageKey)
    : "";
  const announcementLate = announcementDays < 0;
  const announcementAria = announcement
    ? announcementLate
      ? t("hud.announcementLateAria", { model: announcementName })
      : t("hud.announcementAria", {
          model: announcementName,
          days: Math.max(0, announcementDays),
        })
    : "";
  const announcementChip = announcement ? (
    <span
      title={announcementAria}
      aria-label={announcementAria}
      className="inline-flex h-7 max-w-[132px] shrink-0 items-center gap-1.5 rounded-md border border-primary/50 px-2"
    >
      <Megaphone size={13} className="shrink-0 text-primary" />
      <Mono
        className={cn(
          "truncate text-[11px]",
          announcementLate ? "text-red-400" : "text-primary",
        )}
      >
        {announcementLate
          ? t("hud.announcementLate", { model: announcementName })
          : t("hud.announcementChip", {
              model: announcementName,
              days: Math.max(0, announcementDays),
            })}
      </Mono>
    </span>
  ) : null;

  const parkedButton = parked ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => openFundingOffer(parked.id)}
          aria-label={t("hud.parkedOfferAria", { days: parkedDays })}
          className="h-7 gap-1.5 border-primary/50 px-2 text-[11px] text-foreground hover:border-primary hover:bg-primary/10"
        >
          <HandCoins size={13} className="text-primary" />
          <span className="hidden sm:inline">{t("hud.fundingChip")}</span>
          <Mono className="text-primary">
            {t("common.unitDaysShort", { n: parkedDays })}
          </Mono>
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {t("hud.parkedOfferAria", { days: parkedDays })}
      </TooltipContent>
    </Tooltip>
  ) : null;

  return (
    <>
      {/* Desktop HUD */}
      <header className="hidden h-16 shrink-0 items-center gap-4 border-b border-border bg-card px-4 md:flex">
        <div className="flex min-w-0 max-w-[190px] items-center gap-2.5">
          <BrandLogo
            shape={game.company.logo.shape}
            icon={game.company.logo.icon}
            color={game.company.logo.color}
            size={34}
            className="rounded-md"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight tracking-tight">
              {game.company.name}
            </p>
            <p className="truncate text-[11px] leading-tight text-muted-foreground">
              {city.name}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-5">
          <div className="min-w-[76px]">
            <StatLabel>{t("hud.cash")}</StatLabel>
            <StatValue danger={game.cash < 0}>{cashText}</StatValue>
          </div>
          <div
            className="min-w-[52px]"
            data-tutorial="hud-runway"
            title={t("hud.runwayTitle")}
          >
            <StatLabel>{t("hud.runway")}</StatLabel>
            <StatValue danger={lowRunway}>{runway}</StatValue>
          </div>
          <div className="min-w-[88px]" title={burnTitle}>
            <StatLabel>{t("hud.net")}</StatLabel>
            <StatValue>{netText}</StatValue>
          </div>
          <div className="min-w-[52px]">
            <StatLabel>{t("hud.compute")}</StatLabel>
            <StatValue danger={computeDanger}>{computeText}</StatValue>
          </div>
          <div className="min-w-[52px]">
            <StatLabel>{t("hud.users")}</StatLabel>
            <StatValue>{usersText}</StatValue>
          </div>
                    <div
            className="min-w-[44px]"
            data-tutorial="hud-equity"
            title={t("hud.equityTitle", {
              pct: formatNumber(game.equity * 100, 1),
            })}
          >
            <StatLabel>{t("hud.equity")}</StatLabel>
            <StatValue>
              {t("hud.equityValue", {
                pct: formatNumber(game.equity * 100, 0),
              })}
            </StatValue>
          </div>
          <div
            className="min-w-[40px]"
            title={hypeAria}
            role="img"
            aria-label={hypeAria}
          >
            <StatLabel>
              {t("hud.hype")}
              {disappointmentDays > 0 && (
                <span
                  aria-hidden="true"
                  className="ml-1 inline-block size-1.5 rounded-full bg-red-400 align-middle"
                />
              )}
            </StatLabel>
            <StatValue className={bubble ? "text-primary" : undefined}>
              {formatNumber(Math.floor(game.hype), 0)}
            </StatValue>
          </div>
        </div>

        <div className="min-w-[200px] flex-1">
          <UtilizationBar metrics={metrics} />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasPayroll && (
            <span
              title={burnTitle}
              className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-border px-2 text-muted-foreground"
            >
              <UsersThree size={13} className="shrink-0" />
              <Mono className="text-[11px]">
                {t("hud.payrollChip", {
                  value: formatMoney(metrics.payrollCost, { decimals: 0 }),
                })}
              </Mono>
            </span>
          )}
          {announcementChip}
          {parkedButton}
          {inboxButton}
          <div className="mr-1 min-w-[70px] text-right">
            <StatLabel>{t("hud.day")}</StatLabel>
            <StatValue>{dateText}</StatValue>
          </div>
          <SpeedControl
            speed={speed}
            paused={paused}
            onSetSpeed={setSpeed}
            onTogglePause={togglePause}
          />
        </div>
      </header>

      {/* Mobile HUD */}
      <header className="flex shrink-0 flex-col gap-2.5 border-b border-border bg-card px-3 pb-2.5 pt-2 md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <BrandLogo
            shape={game.company.logo.shape}
            icon={game.company.logo.icon}
            color={game.company.logo.color}
            size={26}
          />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold leading-tight tracking-tight">
            {game.company.name}
          </p>
          {announcementChip}
          {parkedButton}
          {inboxButton}
          <SpeedControl
            speed={speed}
            paused={paused}
            onSetSpeed={setSpeed}
            onTogglePause={togglePause}
            compact
          />
        </div>

        <div className="grid grid-cols-3 gap-x-3 gap-y-2">
          <div className="min-w-0">
            <StatLabel>{t("hud.cash")}</StatLabel>
            <StatValue danger={game.cash < 0}>{cashText}</StatValue>
          </div>
          <div
            className="min-w-0"
            data-tutorial="hud-runway"
            title={t("hud.runwayTitle")}
          >
            <StatLabel>{t("hud.runway")}</StatLabel>
            <StatValue danger={lowRunway}>{runway}</StatValue>
          </div>
          <div className="min-w-0">
            <StatLabel>{t("hud.users")}</StatLabel>
            <StatValue>{usersText}</StatValue>
          </div>
          <div className="min-w-0" title={burnTitle}>
            <StatLabel>{t("hud.net")}</StatLabel>
            <StatValue className="text-[12.5px]">{netText}</StatValue>
          </div>
          <div className="min-w-0">
            <StatLabel>{t("hud.compute")}</StatLabel>
            <StatValue danger={computeDanger}>{computeText}</StatValue>
          </div>
          <div className="min-w-0" title={hypeAria} role="img" aria-label={hypeAria}>
            <StatLabel>
              {t("hud.hype")}
              {disappointmentDays > 0 && (
                <span
                  aria-hidden="true"
                  className="ml-1 inline-block size-1.5 rounded-full bg-red-400 align-middle"
                />
              )}
            </StatLabel>
            <StatValue className={bubble ? "text-primary" : undefined}>
              {formatNumber(Math.floor(game.hype), 0)}
            </StatValue>
          </div>
          <div className="min-w-0">
            <StatLabel>{t("hud.day")}</StatLabel>
            <StatValue>{dateText}</StatValue>
          </div>
          <div
            className="min-w-0"
            data-tutorial="hud-equity"
            title={t("hud.equityTitle", {
              pct: formatNumber(game.equity * 100, 1),
            })}
          >
            <StatLabel>{t("hud.equity")}</StatLabel>
            <StatValue>
              {t("hud.equityValue", {
                pct: formatNumber(game.equity * 100, 0),
              })}
            </StatValue>
          </div>
        </div>

        <UtilizationBar metrics={metrics} />
      </header>
    </>
  );
}
