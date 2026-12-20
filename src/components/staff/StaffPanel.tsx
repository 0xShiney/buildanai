"use client";

import { Trash, UserPlus, UsersThree } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { Progress } from "@/components/ui/progress";
import { STAFF_ECONOMY, getStaffRole } from "@/data/staff";
import {
  getPayroll,
  getSafetyCoverage,
  getStaffMemberEffect,
  getTrustChurnMultiplier,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

const EPS = 1e-9;

function roleName(role: string): string {
  return t(`staff.role.${role}` as MessageKey);
}

function roleEffectText(role: string, effect: number): string {
  const value = effect < 1 ? formatNumber(effect * 100, 0) : formatNumber(effect, 0);
  return t(`staff.roleEffect.${role}` as MessageKey, { value });
}

function TraitList({ traits }: { traits: string[] }) {
  if (traits.length === 0) return null;
  return (
    <div className="mt-2 flex flex-col gap-1">
      {traits.map((trait) => (
        <div key={trait} className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span className="rounded-sm bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium leading-none text-primary">
            {t(`staff.trait.${trait}` as MessageKey)}
          </span>
          <span className="text-[10px] leading-snug text-muted-foreground">
            {t(`staff.traitDesc.${trait}` as MessageKey)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function StaffPanel() {
  const game = useGameStore((state) => state.game);
  const hireCandidate = useGameStore((state) => state.hireCandidate);
  const fireStaff = useGameStore((state) => state.fireStaff);

  if (!game) return null;

  const payroll = getPayroll(game);
  const churnMult = getTrustChurnMultiplier(game);
  const teamFull = game.staff.length >= STAFF_ECONOMY.teamCap;
  const fee = formatMoney(STAFF_ECONOMY.recruitingFee);
  const affordable = game.cash + EPS >= STAFF_ECONOMY.recruitingFee;
  const safetyCoverage = getSafetyCoverage(game);
  const tutorialCandidateId = game.candidates[0]?.id;

  return (
    <div className="flex flex-col gap-4">
      {/* Trust + payroll */}
      <section className="surface p-4" data-tutorial="staff-trust">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{t("staff.trust.title")}</h3>
            <Mono className="mt-1 block text-[11px] text-muted-foreground">
              {t("staff.trust.churn", { value: formatNumber(churnMult, 2) })}
            </Mono>
          </div>
          <Mono className="shrink-0 text-2xl font-semibold leading-none">
            {t("staff.trust.value", { value: formatNumber(game.trust, 0) })}
          </Mono>
        </div>
        <Progress
          value={Math.max(0, Math.min(100, game.trust))}
          aria-label={t("staff.trust.title")}
          className="mt-3 h-2 rounded-[3px] bg-background"
        />
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          {t("staff.trust.note")}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("staff.payroll")}
            </p>
            <Mono className="mt-0.5 block truncate text-xs font-medium">
              {t("staff.payrollValue", { value: formatMoney(payroll) })}
            </Mono>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("staff.team", {
                count: game.staff.length,
                cap: STAFF_ECONOMY.teamCap,
              })}
            </p>
            <Mono className="mt-0.5 block truncate text-xs font-medium">
              {t("staff.safetyCoverage", {
                value: formatNumber(safetyCoverage * 100, 0),
              })}
            </Mono>
          </div>
        </div>
        <Mono className="mt-2 block text-[10px] text-muted-foreground">
          {t("staff.hiringFee", { fee })}
        </Mono>
      </section>

      {/* Candidates */}
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="text-sm font-semibold">{t("staff.candidates.title")}</h3>
          <Mono className="text-[10px] text-muted-foreground">
            {t("staff.candidates.refresh", {
              days: STAFF_ECONOMY.refreshEveryDays,
            })}
          </Mono>
        </div>
        {game.candidates.length === 0 ? (
          <p className="rounded-md border border-dashed border-border bg-background/40 px-4 py-4 text-xs text-muted-foreground">
            {t("staff.candidates.empty")}
          </p>
        ) : (
          game.candidates.map((candidate) => {
            const name = roleName(candidate.role);
            const role = getStaffRole(candidate.role);
            return (
              <article key={candidate.id} className="surface p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold">{name}</h4>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {roleEffectText(candidate.role, role.effect)}
                    </p>
                    <Mono className="mt-1 block text-[10px] text-muted-foreground">
                      {t("staff.quality", {
                        value: formatNumber(candidate.quality, 2),
                      })}
                    </Mono>
                  </div>
                  <div className="shrink-0 text-right">
                    <Mono className="block text-sm font-semibold leading-none">
                      {t("staff.candidate.salary", {
                        value: formatMoney(candidate.salary),
                      })}
                    </Mono>
                  </div>
                </div>
                <TraitList traits={candidate.traits} />
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
                  <span className="min-w-0 text-[11px] leading-snug text-muted-foreground">
                    {teamFull
                      ? t("staff.candidate.capReached", {
                          cap: STAFF_ECONOMY.teamCap,
                        })
                      : !affordable
                        ? t("staff.candidate.noCash", { fee })
                        : t("staff.hiringFee", { fee })}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={teamFull || !affordable}
                    data-tutorial={
                      candidate.id === tutorialCandidateId
                        ? "hire-candidate"
                        : undefined
                    }
                    onClick={() => hireCandidate(candidate.id)}
                    aria-label={t("staff.candidate.hireAria", {
                      role: name,
                      fee,
                    })}
                    className="shrink-0 gap-1.5"
                  >
                    <UserPlus size={14} />
                    {t("staff.candidate.hire")}
                  </Button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Roster */}
      <section className="flex flex-col gap-2" data-tutorial="staff-roster">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          <UsersThree size={15} className="text-primary" />
          {t("staff.roster.title")}
        </h3>
        {game.staff.length === 0 ? (
          <p className="rounded-md border border-dashed border-border bg-background/40 px-4 py-4 text-xs leading-relaxed text-muted-foreground">
            {t("staff.roster.empty")}
          </p>
        ) : (
          game.staff.map((member) => {
            const name = roleName(member.role);
            const role = getStaffRole(member.role);
            const effect = getStaffMemberEffect(member);
            return (
              <article key={member.id} className="surface p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-sm font-semibold">{name}</h4>
                      <span
                        className={cn(
                          "rounded-sm px-1.5 py-0.5 text-[10px] font-medium leading-none",
                          member.effectMultiplier < 0.999
                            ? "bg-red-500/15 text-red-300"
                            : "bg-primary/15 text-primary",
                        )}
                      >
                        {roleEffectText(member.role, effect)}
                      </span>
                    </div>
                    <Mono className="mt-1 block text-[10px] text-muted-foreground">
                      {t("staff.quality", {
                        value: formatNumber(member.quality, 2),
                      })}{" "}
                      · {t("staff.candidate.salary", {
                        value: formatMoney(member.salary),
                      })}
                    </Mono>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => fireStaff(member.id)}
                    aria-label={t("staff.fireAria", { role: name })}
                    className="shrink-0 text-muted-foreground hover:text-red-300"
                  >
                    <Trash size={13} />
                    {t("staff.fire")}
                  </Button>
                </div>
                <TraitList traits={member.traits} />
                <p className="mt-2 text-[10px] text-muted-foreground">
                  {roleEffectText(member.role, role.effect)}
                </p>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
