"use client";

import { WorldMap } from "@/components/map/WorldMap";
import { Button } from "@/components/ui/button";
import { CONTINENT_IDS, type ContinentId } from "@/data/continents";
import { t } from "@/i18n";
import type { OnboardingDraft } from "./draft";

interface ContinentStepProps {
  draft: OnboardingDraft;
  onSelect: (continent: ContinentId) => void;
}

export function ContinentStep({ draft, onSelect }: ContinentStepProps) {
  return (
    <section className="flex flex-1 flex-col py-2 sm:py-5">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {t("onboarding.continent.title")}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        {t("onboarding.continent.desc")}
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="surface aspect-[960/520] overflow-hidden bg-[#0b0b0e]">
          <WorldMap
            mode="onboarding"
            selectedContinent={draft.continent}
            onSelectContinent={onSelect}
          />
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("onboarding.continent.label")}
          </p>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {CONTINENT_IDS.map((continent) => {
              const selected = draft.continent === continent;
              return (
                <Button
                  key={continent}
                  type="button"
                  variant="outline"
                  aria-pressed={selected}
                  onClick={() => onSelect(continent)}
                  className={
                    selected
                      ? "justify-start border-primary bg-primary/10 text-foreground hover:bg-primary/15"
                      : "justify-start"
                  }
                >
                  {t(`continent.${continent}`)}
                </Button>
              );
            })}
          </div>
          {!draft.continent && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("onboarding.continent.pick")}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
