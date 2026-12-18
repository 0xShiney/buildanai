"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { getCitiesByContinent, getCity } from "@/data/cities";
import type { ContinentId } from "@/data/continents";
import { t } from "@/i18n";
import { randomSeed } from "@/lib/random";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";
import { CityStep } from "./CityStep";
import { CompanyStep } from "./CompanyStep";
import { ContinentStep } from "./ContinentStep";
import {
  createInitialDraft,
  getAccent,
  rollDraftLogo,
  rollDraftName,
  type OnboardingDraft,
} from "./draft";
import { LogoStep } from "./LogoStep";

const STEP_COUNT = 4;

export function Onboarding() {
  const newGame = useGameStore((state) => state.newGame);
  const [draft, setDraft] = useState<OnboardingDraft>(() => createInitialDraft());
  const [step, setStep] = useState(0);

  const accent = getAccent(draft.colorId);

  useEffect(() => {
    document.documentElement.style.setProperty("--brand", accent.value);
  }, [accent.value]);

  const update = (patch: Partial<OnboardingDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };

  const selectContinent = (continent: ContinentId) => {
    setDraft((current) => ({
      ...current,
      continent,
      cityId:
        current.cityId && getCity(current.cityId).continent === continent
          ? current.cityId
          : null,
    }));
  };

  const canNext =
    step === 0
      ? draft.name.trim().length > 0
      : step === 2
        ? draft.continent !== null
        : true;

  const goNext = () => {
    if (!canNext) return;
    if (step === 2 && draft.continent) {
      const firstCity = getCitiesByContinent(draft.continent)[0];
      setDraft((current) => ({
        ...current,
        cityId: current.cityId ?? firstCity?.id ?? null,
      }));
    }
    setStep((current) => Math.min(STEP_COUNT - 1, current + 1));
    window.scrollTo({ top: 0 });
  };

  const goBack = () => {
    setStep((current) => Math.max(0, current - 1));
    window.scrollTo({ top: 0 });
  };

  const confirm = () => {
    if (!draft.continent || draft.name.trim().length === 0) return;
    const cities = getCitiesByContinent(draft.continent);
    const chosen = cities.find((city) => city.id === draft.cityId) ?? cities[0];
    if (!chosen) return;
    newGame({
      name: draft.name.trim(),
      logo: { shape: draft.shape, icon: draft.icon, color: accent.value },
      cityId: chosen.id,
      seed: randomSeed(),
    });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandLogo
            shape={draft.shape}
            icon={draft.icon}
            color={accent.value}
            size={28}
          />
          <span className="truncate text-sm font-semibold tracking-tight">
            {t("app.name")}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden text-xs text-muted-foreground sm:inline">
            {t("onboarding.eyebrow")}
          </span>
          <Mono className="text-xs text-muted-foreground">
            {t("onboarding.step", { current: step + 1, total: STEP_COUNT })}
          </Mono>
          <div className="flex gap-1" aria-hidden="true">
            {Array.from({ length: STEP_COUNT }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-1 w-4 rounded-full sm:w-5",
                  index <= step ? "bg-primary" : "bg-muted",
                )}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-4 sm:px-6">
        <div
          key={step}
          className="flex flex-1 flex-col duration-200 animate-in fade-in-0"
        >
          {step === 0 && (
            <CompanyStep
              draft={draft}
              onChange={update}
              onRoll={() => update(rollDraftName(draft))}
              onNext={goNext}
            />
          )}
          {step === 1 && (
            <LogoStep
              draft={draft}
              onChange={update}
              onRoll={() => update(rollDraftLogo(draft))}
            />
          )}
          {step === 2 && (
            <ContinentStep draft={draft} onSelect={selectContinent} />
          )}
          {step === 3 && draft.continent && (
            <CityStep
              draft={draft}
              continent={draft.continent}
              onSelectCity={(cityId) => update({ cityId })}
              onConfirm={confirm}
            />
          )}
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div>
          {step > 0 && (
            <Button type="button" variant="ghost" onClick={goBack}>
              <ArrowLeft size={16} />
              {t("common.back")}
            </Button>
          )}
        </div>
        <div>
          {step < STEP_COUNT - 1 && (
            <Button type="button" onClick={goNext} disabled={!canNext}>
              {step === 2
                ? t("onboarding.continent.next")
                : t("onboarding.next")}
              <ArrowRight size={16} />
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
