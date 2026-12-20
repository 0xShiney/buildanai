"use client";

import { Bank, HandCoins, TrendUp } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import {
  FUNDING,
  FUNDING_ROUNDS,
  type FundingRoundDef,
} from "@/data/m4";
import {
  getActiveKpiOffer,
  getCurrentOffer,
  getCurrentRound,
  getIpoReadiness,
  getKpiValue,
  getValuation,
  type FundingOffer,
  type GameState,
  type IpoReadiness,
  type KpiKind,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

function kpiText(kind: KpiKind, target: number): string {
  const value =
    kind === "revenue"
      ? formatMoney(target)
      : formatNumber(target, 0);
  return t(`funding.kpi.${kind}` as MessageKey, { target: value });
}

function kpiValueText(kind: KpiKind, value: number): string {
  return kind === "revenue"
    ? formatMoney(value, { decimals: 0 })
    : formatNumber(value, 1);
}

function roundName(def: FundingRoundDef): string {
  return t(`funding.round.${def.id}` as MessageKey);
}

function OfferCard({ game, offer }: { game: GameState; offer: FundingOffer }) {
  const acceptOffer = useGameStore((state) => state.acceptOffer);
  const declineOffer = useGameStore((state) => state.declineOffer);
  const def = FUNDING_ROUNDS.find((round) => round.id === offer.roundId);
  const pending = offer.status === "pending";
  const youAfter = Math.max(0, (game.equity * (1 - offer.equity)) * 100);
  return (
    <section className="surface p-4" data-tutorial="funding-offer">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">
            {def ? roundName(def) : offer.roundId}
          </h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {t("funding.equityLine", {
              pct: Math.round(offer.equity * 100),
            })}
            {offer.pitched ? " · " : ""}
            {offer.pitched ? t("funding.panel.pitch") : ""}
          </p>
        </div>
        <Mono className="shrink-0 text-lg font-semibold leading-none text-primary">
          +{formatMoney(offer.amount)}
        </Mono>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        {t("funding.termsNote", {
          pct: Math.round(offer.equity * 100),
          you: formatNumber(youAfter, 1),
        })}
      </p>
      <div className="mt-3 rounded-md border border-border bg-background px-3 py-2.5">
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {t("funding.kpi.title")}
        </p>
        <p className="mt-1 text-xs font-medium">
          {kpiText(offer.kpi.kind, offer.kpi.target)}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {t("funding.kpi.deadline", { days: offer.kpi.deadlineDays })} ·{" "}
          {t("funding.kpi.current", {
            current: kpiValueText(
              offer.kpi.kind,
              getKpiValue(game, offer.kpi.kind),
            ),
          })}
        </p>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
        {t("funding.kpi.hit")} {t("funding.kpi.miss")}
      </p>
      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={() => declineOffer(offer.id)}
          disabled={!pending}
          className="bg-background"
        >
          {t("funding.decline")}
        </Button>
        <Button type="button" onClick={() => acceptOffer(offer.id)}>
          {t("funding.accept", { amount: formatMoney(offer.amount) })}
        </Button>
      </div>
    </section>
  );
}

function IpoCard({ game, readiness }: { game: GameState; readiness: IpoReadiness }) {
  const goPublic = useGameStore((state) => state.goPublic);
  const check = (ok: boolean, label: string) => (
    <li
      className={cn(
        "flex items-center justify-between gap-2 text-[11px]",
        ok ? "text-primary" : "text-muted-foreground",
      )}
    >
      <span>{label}</span>
      <span aria-hidden="true">{ok ? "✓" : "·"}</span>
    </li>
  );
  const done = game.stage === "ipo";
  const sandbox = game.mode === "sandbox";
  return (
    <section className="surface p-4">
      <div className="flex items-center gap-2">
        <TrendUp size={15} className="text-primary" />
        <h3 className="text-sm font-semibold">
          {t("funding.panel.ipoTitle")}
        </h3>
      </div>
      {done ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("funding.panel.ipoDone")}
        </p>
      ) : sandbox ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("funding.panel.ipoSandbox")}
        </p>
      ) : (
        <>
          <ul className="mt-3 space-y-1">
            {check(
              readiness.valuationOk,
              t("funding.panel.ipoValuation", {
                target: formatMoney(FUNDING.ipo.minValuation),
              }),
            )}
            {check(
              readiness.revenueOk,
              t("funding.panel.ipoRevenue", {
                target: formatMoney(FUNDING.ipo.minRevenue),
              }),
            )}
            {check(
              readiness.trustOk,
              t("funding.panel.ipoTrust", { target: FUNDING.ipo.minTrust }),
            )}
          </ul>
          <p className="mt-2.5 text-[11px] leading-snug text-muted-foreground">
            {t("funding.panel.ipoMood", {
              mood: formatNumber(readiness.mood, 2),
              amount: formatMoney(readiness.raise),
            })}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
            {readiness.ready
              ? t("funding.panel.ipoReady")
              : t("funding.panel.ipoLocked")}
          </p>
          <Button
            type="button"
            disabled={!readiness.ready}
            onClick={goPublic}
            className="mt-3 w-full"
          >
            {t("funding.panel.ipoButton")}
          </Button>
        </>
      )}
    </section>
  );
}

export function FundingPanel() {
  const game = useGameStore((state) => state.game);
  const pitchFunding = useGameStore((state) => state.pitchFunding);
  if (!game) return null;

  const round = getCurrentRound(game);
  const offer = getCurrentOffer(game);
  const activeKpi = getActiveKpiOffer(game);
  const valuation = getValuation(game);
  const readiness = getIpoReadiness(game);
  const accepted = game.fundingOffers.filter(
    (item) => item.status === "accepted",
  );
  const kpiValue = activeKpi
    ? getKpiValue(game, activeKpi.kpi.kind)
    : 0;
  const kpiDaysLeft =
    activeKpi?.kpi.deadlineDay !== undefined
      ? Math.max(0, activeKpi.kpi.deadlineDay - game.day)
      : 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="surface px-3 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("funding.panel.equity")}
          </p>
          <Mono className="mt-1 block text-sm font-semibold">
            {formatNumber(game.equity * 100, 1)}%
          </Mono>
        </div>
        <div className="surface px-3 py-2.5" data-tutorial="funding-board">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("funding.panel.board")}
          </p>
          <Mono
            className={cn(
              "mt-1 block text-sm font-semibold",
              game.boardTrust < 30 ? "text-red-400" : "text-foreground",
            )}
          >
            {formatNumber(Math.round(game.boardTrust), 0)}
          </Mono>
        </div>
        <div className="surface px-3 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("funding.panel.valuation")}
          </p>
          <Mono className="mt-1 block text-sm font-semibold">
            {formatMoney(valuation)}
          </Mono>
        </div>
        <div className="surface px-3 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("funding.panel.stage")}
          </p>
          <p className="mt-1 truncate text-sm font-semibold">
            {t(`stage.${game.stage}` as MessageKey)}
          </p>
        </div>
      </div>

      {activeKpi && (
        <section className="surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {t("funding.panel.activeKpi")}
              </p>
              <p className="mt-1 text-sm font-semibold">
                {kpiText(activeKpi.kpi.kind, activeKpi.kpi.target)}
              </p>
            </div>
            <Mono
              className={cn(
                "shrink-0 text-xs font-medium",
                kpiDaysLeft <= 10 ? "text-red-400" : "text-primary",
              )}
            >
              {t("funding.kpi.daysLeft", { days: kpiDaysLeft })}
            </Mono>
          </div>
          <Mono className="mt-2 block text-[11px] text-muted-foreground">
            {t("funding.kpi.current", {
              current: kpiValueText(activeKpi.kpi.kind, kpiValue),
            })}
          </Mono>
        </section>
      )}

      {offer ? (
        <OfferCard game={game} offer={offer} />
      ) : round ? (
        <section className="surface p-4">
          <div className="flex items-center gap-2">
            <HandCoins size={15} className="text-primary" />
            <h3 className="text-sm font-semibold">{roundName(round)}</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {t("funding.panel.noOffer")}
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
            {t("funding.panel.pitchNote")}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3 w-full bg-background"
            aria-label={t("funding.panel.pitchAria")}
            onClick={pitchFunding}
          >
            {t("funding.panel.pitch")}
          </Button>
        </section>
      ) : (
        <section className="surface p-4">
          <div className="flex items-center gap-2">
            <Bank size={15} className="text-primary" />
            <p className="text-xs text-muted-foreground">
              {t("funding.panel.allRounds")}
            </p>
          </div>
        </section>
      )}

      {accepted.length > 0 && (
        <section className="surface p-4">
          <h3 className="text-sm font-semibold">
            {t("funding.panel.history")}
          </h3>
          <ul className="mt-2 space-y-1.5">
            {accepted.map((item) => {
              const def = FUNDING_ROUNDS.find((r) => r.id === item.roundId);
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground"
                >
                  <span>
                    {t("funding.panel.historyRow", {
                      round: def ? roundName(def) : item.roundId,
                      amount: formatMoney(item.amount),
                      pct: Math.round(item.equity * 100),
                    })}
                  </span>
                  {item.kpiResult && (
                    <span
                      className={cn(
                        item.kpiResult === "hit"
                          ? "text-primary"
                          : "text-red-400",
                      )}
                    >
                      {item.kpiResult === "hit"
                        ? t("funding.panel.kpiHit")
                        : t("funding.panel.kpiMiss")}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <IpoCard game={game} readiness={readiness} />
    </div>
  );
}
