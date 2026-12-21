"use client";

import { Megaphone, TrendUp, Warning } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { NumberField } from "@/components/ui/number-field";
import { Switch } from "@/components/ui/switch";
import { BALANCE } from "@/data/balance";
import { BUSINESS, ENTERPRISE } from "@/data/m4";
import { PLANS, PLAN_ECONOMY, type PlanDef } from "@/data/plans";
import {
  getBusinessSeatGrowth,
  getFreeServingModel,
  getGrowthMultiplier,
  getLiveModel,
  getPlanEconomy,
  isBusinessUnlocked,
  isEnterpriseUnlocked,
  isHypeBubble,
  isPlusUnlocked,
  isProUnlocked,
  type PlanLine,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatGameDate, formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

function Stat({
  label,
  value,
  danger,
  positive,
}: {
  label: string;
  value: string;
  danger?: boolean;
  positive?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <Mono
        className={cn(
          "mt-0.5 block truncate text-xs font-medium",
          danger
            ? "text-red-400"
            : positive
              ? "text-primary"
              : "text-foreground",
        )}
      >
        {value}
      </Mono>
    </div>
  );
}

function PlanMetrics({ line, label }: { line: PlanLine; label: string }) {
  const negative = line.margin < -0.005;
  return (
    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-4">
      <Stat
        label={label}
        value={formatNumber(Math.floor(line.users), 0)}
      />
      <Stat
        label={t("plan.revenue")}
        value={formatMoney(line.dailyRevenue, { decimals: 2 })}
      />
      <Stat
        label={t("plan.computeCost")}
        value={formatMoney(line.dailyComputeCost, { decimals: 2 })}
      />
      <div className="min-w-0">
        <p
          className={cn(
            "text-[10px] font-medium uppercase tracking-wider",
            negative ? "text-red-400" : "text-muted-foreground",
          )}
        >
          {line.margin < -0.005 ? t("plan.marginNegative") : t("plan.margin")}
        </p>
        <Mono
          className={cn(
            "mt-0.5 block truncate text-xs font-medium",
            negative
              ? "text-red-400"
              : line.margin > 0.005
                ? "text-primary"
                : "text-foreground",
          )}
        >
          {formatMoney(line.margin, { decimals: 2, signed: true })}
        </Mono>
      </div>
    </div>
  );
}

function lockReason(game: ReturnType<typeof useGameStore.getState>["game"], plan: PlanDef): string | null {
  if (!game) return null;
  if (plan.id === "plus" && !isPlusUnlocked(game)) {
    return t("plan.locked.plus", { users: PLAN_ECONOMY.plusUnlockUsers });
  }
  if (plan.id === "pro" && !isProUnlocked(game)) {
    return t("plan.locked.pro", { users: PLAN_ECONOMY.proUnlockUsers });
  }
  if (plan.id === "api") {
    const flagship = getLiveModel(game);
    const score = flagship?.score ?? 0;
    const capable =
      score + 1e-9 >= PLAN_ECONOMY.api.minScore &&
      (game.hype + 1e-9 >= PLAN_ECONOMY.api.minHype ||
        game.stats.apiUnlocked);
    if (!capable) return t("plan.locked.api");
  }
  if (plan.id === "business" && !isBusinessUnlocked(game)) {
    return t("plan.business.locked");
  }
  return null;
}

export function PricingPanel() {
  const game = useGameStore((state) => state.game);
  const locale = useGameStore((state) => state.locale);
  const runTeaser = useGameStore((state) => state.runTeaser);
  const runDemoDay = useGameStore((state) => state.runDemoDay);
  const cancelAnnouncement = useGameStore((state) => state.cancelAnnouncement);
  const setPlanPrice = useGameStore((state) => state.setPlanPrice);
  const setPlanLimit = useGameStore((state) => state.setPlanLimit);
  const setProFlagship = useGameStore((state) => state.setProFlagship);
  const setApiPrice = useGameStore((state) => state.setApiPrice);
  const setBusinessPrice = useGameStore((state) => state.setBusinessPrice);

  if (!game) return null;

  const economy = getPlanEconomy(game);
  const growthMult = getGrowthMultiplier(game);
  const bubble = isHypeBubble(game);
  const flagship = getLiveModel(game);
  const freeServing = getFreeServingModel(game);
  const miniServing = Boolean(freeServing?.distilledFrom);
  const announcement = game.announcement;
  const announceDays = announcement ? announcement.promisedDay - game.day : 0;
  const announcementName = announcement
    ? t(`training.model.${announcement.modelId}.name` as MessageKey)
    : "";
  const disappoint = game.disappointment;
  const priceDropCooldown = Math.max(0, game.plans.priceDropReadyDay - game.day);
  const teaser = BALANCE.hype.teaser;
  const demo = BALANCE.hype.demoDay;
  const canTease = game.cash >= teaser.cost;
  const canDemo = game.cash >= demo.cost && Boolean(flagship);
  const servingSaved = Math.max(
    0,
    economy.flagshipServingCost - economy.servingCost,
  );

  const lineFor = (id: PlanDef["id"]) => economy.lines[id];

  const renderSettings = (plan: PlanDef) => {
    if (plan.id === "free") {
      const factor = economy.freeGrowthFactor;
      return (
        <div className="mt-3 border-t border-border pt-3">
          <NumberField
            label={t("plan.free.limit")}
            ariaLabel={t("plan.inputAria", { label: t("plan.free.limit") })}
            value={game.plans.freeLimit}
            min={plan.minLimit}
            max={plan.maxLimit}
            step={1}
            onChange={(value) => setPlanLimit("free", value)}
            className="max-w-[180px]"
          />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {t("plan.free.growthNote", {
              factor: formatNumber(factor, 2),
            })}
          </p>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-[11px] text-muted-foreground">
              {t("plan.serving.title")}
            </span>
            <Mono className="text-xs font-medium">
              {t("plan.serving.now", {
                value: formatMoney(economy.servingCost, { decimals: 2 }),
              })}
            </Mono>
          </div>
          {miniServing && (
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <Mono className="text-[11px] text-primary">
                {t("plan.serving.saved", {
                  value: formatMoney(servingSaved, { decimals: 2 }),
                })}
              </Mono>
              <Mono className="text-[11px] text-muted-foreground line-through">
                {t("plan.serving.before", {
                  value: formatMoney(economy.flagshipServingCost, {
                    decimals: 2,
                  }),
                })}
              </Mono>
            </div>
          )}
          {!miniServing && (
            <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
              {t("plan.serving.note")}
            </p>
          )}
        </div>
      );
    }

    if (plan.id === "plus") {
      return (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3">
          <NumberField
            label={t("plan.plus.price")}
            ariaLabel={t("plan.inputAria", { label: t("plan.plus.price") })}
            value={game.plans.plusPrice}
            min={plan.minPrice}
            max={plan.maxPrice}
            step={1}
            prefix="$"
            onChange={(value) => setPlanPrice("plus", value)}
          />
          <NumberField
            label={t("plan.plus.limit")}
            ariaLabel={t("plan.inputAria", { label: t("plan.plus.limit") })}
            value={game.plans.plusLimit}
            min={plan.minLimit}
            max={plan.maxLimit}
            step={20}
            onChange={(value) => setPlanLimit("plus", value)}
          />
        </div>
      );
    }

    if (plan.id === "pro") {
      return (
        <div className="mt-3 border-t border-border pt-3">
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label={t("plan.pro.price")}
              ariaLabel={t("plan.inputAria", { label: t("plan.pro.price") })}
              value={game.plans.proPrice}
              min={plan.minPrice}
              max={plan.maxPrice}
              step={5}
              prefix="$"
              onChange={(value) => setPlanPrice("pro", value)}
            />
            <NumberField
              label={t("plan.pro.limit")}
              ariaLabel={t("plan.inputAria", { label: t("plan.pro.limit") })}
              value={game.plans.proLimit}
              min={plan.minLimit}
              max={plan.maxLimit}
              step={200}
              onChange={(value) => setPlanLimit("pro", value)}
            />
          </div>
          <div className="mt-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium">{t("plan.pro.flagship")}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                {game.plans.proFlagship
                  ? t("plan.pro.flagshipOn")
                  : t("plan.pro.flagshipOff")}
              </p>
            </div>
            <Switch
              checked={game.plans.proFlagship}
              onCheckedChange={setProFlagship}
              aria-label={t("plan.pro.flagship")}
              className="mt-0.5"
            />
          </div>
        </div>
      );
    }

    if (plan.id === "business") {
      return (
        <div className="mt-3 border-t border-border pt-3">
          <NumberField
            label={t("plan.business.price")}
            ariaLabel={t("plan.inputAria", { label: t("plan.business.price") })}
            value={game.plans.businessPrice}
            min={plan.minPrice}
            max={plan.maxPrice}
            step={5}
            prefix="$"
            onChange={(value) => setBusinessPrice(value)}
            className="max-w-[220px]"
          />
          <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
            {t("plan.business.growth", {
              growth: formatNumber(getBusinessSeatGrowth(game), 1),
              mult: formatNumber(BUSINESS.computeWeight, 0),
            })}
          </p>
        </div>
      );
    }

    return (
      <div className="mt-3 border-t border-border pt-3">
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label={t("plan.api.input")}
            ariaLabel={t("plan.inputAria", { label: t("plan.api.input") })}
            value={game.plans.apiInputPrice}
            min={plan.minPrice}
            max={plan.maxPrice}
            step={0.1}
            prefix="$"
            onChange={(value) => setApiPrice("input", value)}
          />
          <NumberField
            label={t("plan.api.output")}
            ariaLabel={t("plan.inputAria", { label: t("plan.api.output") })}
            value={game.plans.apiOutputPrice}
            min={plan.minPrice}
            max={plan.maxPrice}
            step={0.1}
            prefix="$"
            onChange={(value) => setApiPrice("output", value)}
          />
        </div>
        <p className="mt-2.5 text-[11px] leading-snug text-muted-foreground">
          {t("plan.api.usage")}
        </p>
        <p
          className={cn(
            "mt-1 text-[11px] leading-snug",
            game.plans.apiOverloadStreak >= PLAN_ECONOMY.api.reliabilityDays
              ? "text-red-400"
              : "text-muted-foreground",
          )}
        >
          {t("plan.api.reliability")}
        </p>
        {game.plans.apiOverloadStreak > 0 && (
          <Mono
            className={cn(
              "mt-1 block text-[11px]",
              game.plans.apiOverloadStreak >= 2
                ? "text-red-400"
                : "text-muted-foreground",
            )}
          >
            {t("plan.api.streak", { days: game.plans.apiOverloadStreak })}
          </Mono>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Hype */}
      <section className="surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{t("hype.title")}</h3>
            <Mono className="mt-1 block text-[11px] text-muted-foreground">
              {t("hype.growth", { value: formatNumber(growthMult, 2) })}
            </Mono>
          </div>
          <div className="shrink-0 text-right">
            <Mono
              className={cn(
                "block text-2xl font-semibold leading-none",
                bubble ? "text-primary" : "text-foreground",
              )}
            >
              {formatNumber(Math.floor(game.hype), 0)}
              <span className="text-sm text-muted-foreground">
                /{BALANCE.hype.max}
              </span>
            </Mono>
            {bubble && (
              <span className="mt-1 inline-block rounded-sm bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-primary">
                {t("hud.bubble")}
              </span>
            )}
          </div>
        </div>

        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
          {t("hype.decay", { n: BALANCE.hype.decayPerDay })}
        </p>
        {bubble && (
          <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-primary">
            <TrendUp size={13} className="mt-0.5 shrink-0" />
            <span>{t("hype.bubble")}</span>
          </p>
        )}

        {disappoint.daysLeft > 0 && (
          <p className="mt-3 flex items-start gap-1.5 rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-2 text-[11px] leading-snug text-red-300">
            <Warning size={14} weight="fill" className="mt-0.5 shrink-0" />
            <span>
              {t("hype.disappointmentTitle")}:{" "}
              {t("hype.disappointmentValue", {
                pct: Math.round(disappoint.churn * 100),
                days: disappoint.daysLeft,
              })}
            </span>
          </p>
        )}

        {announcement && (
          <div className="mt-3 rounded-md border border-border bg-background px-3 py-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  {t("hype.announcement")}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium">
                  <Megaphone size={13} className="shrink-0 text-primary" />
                  <span className="truncate">
                    {t("hype.announcementValue", {
                      model: announcementName,
                      date: formatGameDate(announcement.promisedDay, locale),
                    })}
                  </span>
                </p>
              </div>
              <Mono
                className={cn(
                  "shrink-0 text-xs font-medium",
                  announceDays < 0 ? "text-red-400" : "text-primary",
                )}
              >
                {announceDays < 0
                  ? t("hype.announcementOverdue")
                  : t("hype.announcementDays", { days: announceDays })}
              </Mono>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="min-w-0 text-[11px] leading-snug text-red-300">
                {t("hype.cancelWarn")}
              </p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={cancelAnnouncement}
                className="shrink-0 border-red-500/40 text-red-200 hover:border-red-400 hover:bg-red-500/10 hover:text-red-100"
              >
                {t("hype.cancelAnnounce")}
              </Button>
            </div>
          </div>
        )}

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canTease}
            onClick={runTeaser}
            className="h-auto flex-col items-start gap-1 whitespace-normal bg-background px-3 py-2.5 text-left"
          >
            <span className="text-xs font-semibold">{t("hype.teaser")}</span>
            <span className="text-[11px] font-normal leading-snug text-muted-foreground">
              {t("hype.teaserMeta", {
                cost: formatMoney(teaser.cost),
                hype: teaser.hype,
              })}
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canDemo}
            onClick={runDemoDay}
            className="h-auto flex-col items-start gap-1 whitespace-normal bg-background px-3 py-2.5 text-left"
          >
            <span className="text-xs font-semibold">{t("hype.demoDay")}</span>
            <span className="text-[11px] font-normal leading-snug text-muted-foreground">
              {t("hype.demoDayMeta", {
                cost: formatMoney(demo.cost),
                hype: demo.hype,
              })}
            </span>
          </Button>
        </div>

        <p className="mt-2.5 text-[11px] leading-snug text-muted-foreground">
          {priceDropCooldown > 0
            ? t("hype.priceDropCooldown", { days: priceDropCooldown })
            : t("hype.priceDropReady")}
        </p>

        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border pt-2.5">
          <Mono className="text-[11px] text-muted-foreground">
            {t("hype.trust", { value: formatNumber(game.trust, 0) })}
          </Mono>
          <span className="text-[11px] leading-snug text-muted-foreground">
            {t("hype.trustNote")}
          </span>
        </div>
      </section>

      {/* Totals */}
      <div className="surface px-3 py-2.5">
        <Mono className="block text-[11px] text-muted-foreground">
          {t("plan.economy.total", {
            revenue: formatMoney(economy.totalRevenue, { decimals: 2 }),
            cost: formatMoney(economy.totalComputeCost, { decimals: 2 }),
            margin: formatMoney(economy.totalMargin, { decimals: 2, signed: true }),
          })}
        </Mono>
      </div>

      {/* Plan cards */}
      {PLANS.map((plan) => {
        const line = lineFor(plan.id);
        const locked = lockReason(game, plan);
        const name = t(`plan.${plan.id}.name` as MessageKey);
        const tag = t(`plan.${plan.id}.tag` as MessageKey);
        const war =
          plan.id === "free"
            ? undefined
            : game.priceWars.find(
                (item) => item.segment === plan.id && item.daysLeft > 0,
              );
        return (
          <section
            key={plan.id}
            data-tutorial={`plan-${plan.id}`}
            className={cn("surface p-4", locked && "opacity-70")}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {tag}
                </p>
              </div>
              {locked ? (
                <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase leading-none tracking-wider text-muted-foreground">
                  {t("plan.lockedBadge")}
                </span>
              ) : (
                <Mono className="shrink-0 text-[11px] text-muted-foreground">
                  {t("plan.computeShare", {
                    pct: formatNumber(line.computeShare * 100, 0),
                  })}
                </Mono>
              )}
            </div>

            {locked ? (
              <p className="mt-3 rounded-md border border-border bg-background px-3 py-2 text-[11px] leading-snug text-muted-foreground">
                {locked}
              </p>
            ) : (
              <>
                <PlanMetrics
                  line={line}
                  label={
                    plan.id === "api"
                      ? t("plan.customers")
                      : plan.id === "business"
                        ? t("plan.business.seats")
                        : t("plan.users")
                  }
                />
                {war && (
                  <p
                    className={cn(
                      "mt-3 rounded-md border px-2.5 py-2 text-[11px] leading-snug",
                      war.matched
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                        : "border-red-500/40 bg-red-500/10 text-red-300",
                    )}
                  >
                    {war.matched
                      ? t("plan.priceWar.matched", {
                          pct: Math.round(war.cutPct * 100),
                          days: war.daysLeft,
                        })
                      : t("plan.priceWar.unmatched", {
                          pct: Math.round(war.cutPct * 100),
                          days: war.daysLeft,
                        })}
                  </p>
                )}
                {renderSettings(plan)}
              </>
            )}
          </section>
        );
      })}

      {/* Enterprise: hidden until trust ≥ 70 and two Sales hires. */}
      {isEnterpriseUnlocked(game) && (
        <section className="surface p-4" data-tutorial="plan-enterprise">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">
                {t("plan.enterprise.name")}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t("plan.enterprise.tag")}
              </p>
            </div>
            <Mono className="shrink-0 text-[11px] text-muted-foreground">
              {t("plan.enterprise.contracts")}: {economy.enterprise.contracts}/
              {ENTERPRISE.maxActive}
            </Mono>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-4">
            <Stat
              label={t("plan.enterprise.revenue")}
              value={formatMoney(economy.enterprise.revenue, { decimals: 2 })}
            />
            <Stat
              label={t("plan.enterprise.cost")}
              value={formatMoney(economy.enterprise.cost, { decimals: 2 })}
            />
            <Stat
              label={t("plan.enterprise.margin")}
              value={formatMoney(economy.enterprise.margin, {
                decimals: 2,
                signed: true,
              })}
              positive={economy.enterprise.margin > 0.005}
              danger={economy.enterprise.margin < -0.005}
            />
            <Stat
              label={t("plan.enterprise.reserved")}
              value={t("plan.enterprise.reservedValue", {
                value: formatNumber(economy.enterprise.demand, 1),
              })}
            />
          </div>
          {game.enterpriseContracts.length === 0 ? (
            <p className="mt-3 rounded-md border border-border bg-background px-3 py-2 text-[11px] leading-snug text-muted-foreground">
              {t("plan.enterprise.none")}
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {game.enterpriseContracts.map((contract) => (
                <li
                  key={contract.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-md border border-border bg-background px-3 py-2 text-[11px]"
                >
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {contract.client}
                    {contract.privateDeploy
                      ? ` · ${t("plan.enterprise.private")}`
                      : ""}
                  </span>
                  <span className="shrink-0 font-mono text-muted-foreground">
                    {formatMoney(contract.dailyRate, { decimals: 0 })}/d ·{" "}
                    {t("plan.enterprise.daysLeft", {
                      days: contract.daysLeft,
                    })}
                    {contract.renewed
                      ? ` · ${t("plan.enterprise.renewed")}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2.5 text-[11px] leading-snug text-muted-foreground">
            {t("plan.enterprise.churnNote")}
          </p>
        </section>
      )}
    </div>
  );
}
