"use client";

import { ArrowsClockwise, LockSimple, LockSimpleOpen } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n";
import type { OnboardingDraft } from "./draft";

interface CompanyStepProps {
  draft: OnboardingDraft;
  onChange: (patch: Partial<OnboardingDraft>) => void;
  onRoll: () => void;
  onNext: () => void;
}

export function CompanyStep({ draft, onChange, onRoll, onNext }: CompanyStepProps) {
  const bothLocked = draft.prefixLocked && draft.suffixLocked;
  const empty = draft.name.trim().length === 0;

  const half = (
    key: "prefix" | "suffix",
    label: string,
    value: string,
    locked: boolean,
  ) => {
    const lockLabel = locked
      ? t(key === "prefix" ? "onboarding.company.unlockPrefix" : "onboarding.company.unlockSuffix")
      : t(key === "prefix" ? "onboarding.company.lockPrefix" : "onboarding.company.lockSuffix");
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="truncate text-sm font-medium">{value}</p>
        </div>
        <Button
          type="button"
          variant={locked ? "default" : "ghost"}
          size="icon-sm"
          aria-label={lockLabel}
          aria-pressed={locked}
          title={lockLabel}
          onClick={() => onChange({ [`${key}Locked`]: !locked })}
        >
          {locked ? (
            <LockSimple size={15} weight="fill" />
          ) : (
            <LockSimpleOpen size={15} />
          )}
        </Button>
      </div>
    );
  };

  return (
    <section className="flex flex-1 flex-col justify-center py-4 sm:py-8">
      <div className="mx-auto w-full max-w-xl">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("onboarding.company.title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("onboarding.company.desc")}
        </p>

        <div className="surface mt-7 p-4 sm:p-5">
          <Label
            htmlFor="company-name"
            className="text-xs font-medium text-muted-foreground"
          >
            {t("onboarding.company.label")}
          </Label>
          <div className="mt-2 flex gap-2">
            <Input
              id="company-name"
              value={draft.name}
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              placeholder={t("onboarding.company.placeholder")}
              onChange={(event) => onChange({ name: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !empty) onNext();
              }}
              className="h-11 min-w-0 flex-1 bg-background text-base font-medium"
            />
            <Button
              type="button"
              variant="outline"
              className="h-11 shrink-0"
              disabled={bothLocked}
              onClick={onRoll}
              aria-label={t("onboarding.company.rollAria")}
            >
              <ArrowsClockwise size={16} />
              {t("common.roll")}
            </Button>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {half("prefix", t("onboarding.company.prefix"), draft.prefix, draft.prefixLocked)}
            {half("suffix", t("onboarding.company.suffix"), draft.suffix, draft.suffixLocked)}
          </div>

          <p className="mt-3 text-xs text-muted-foreground">
            {bothLocked
              ? t("onboarding.company.rollHint")
              : empty
                ? t("onboarding.company.empty")
                : t("onboarding.company.rollHint")}
          </p>
        </div>
      </div>
    </section>
  );
}
