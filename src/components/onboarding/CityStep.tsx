"use client";

import { MapPin } from "@phosphor-icons/react";
import { WorldMap } from "@/components/map/WorldMap";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import { getCitiesByContinent, getCity } from "@/data/cities";
import { CONTINENT_VIEWS, type ContinentId } from "@/data/continents";
import { t } from "@/i18n";
import { getCompanyDomain } from "@/lib/domain";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OnboardingDraft } from "./draft";

interface CityStepProps {
  draft: OnboardingDraft;
  continent: ContinentId;
  onSelectCity: (cityId: string) => void;
  onConfirm: () => void;
}

export function CityStep({
  draft,
  continent,
  onSelectCity,
  onConfirm,
}: CityStepProps) {
  const cities = getCitiesByContinent(continent);
  const selectedCity =
    cities.find((city) => city.id === draft.cityId) ?? cities[0] ?? getCity(draft.cityId ?? "");
  const cityIds = cities.map((city) => city.id);

  return (
    <section className="flex flex-1 flex-col py-2 sm:py-5">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {t("onboarding.city.title")}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        {t("onboarding.city.desc")}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        {t("onboarding.city.email", {
          email: `contact@${getCompanyDomain(draft.name)}`,
        })}
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="surface aspect-[960/520] overflow-hidden bg-[#0b0b0e]">
            <WorldMap
              mode="onboarding"
              selectedContinent={continent}
              view={CONTINENT_VIEWS[continent]}
              cityIds={cityIds}
              selectedCityId={selectedCity.id}
              onSelectCity={onSelectCity}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {t("onboarding.city.mapHint")}
          </p>
          <div className="flex flex-wrap gap-2">
            {cities.map((city) => {
              const selected = city.id === selectedCity.id;
              return (
                <Button
                  key={city.id}
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-pressed={selected}
                  onClick={() => onSelectCity(city.id)}
                  className={
                    selected
                      ? "border-primary bg-primary/10 text-foreground hover:bg-primary/15"
                      : undefined
                  }
                >
                  {city.name}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="surface flex min-w-0 flex-col p-4">
          <h2 className="text-sm font-medium">{t("onboarding.city.compare")}</h2>

          <div className="mt-3 overflow-hidden rounded-md border border-border">
            <table className="w-full table-fixed border-collapse text-left">
              <thead className="bg-muted text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">
                <tr>
                  <th className="w-[27%] px-2 py-2 font-medium">
                    {t("onboarding.city.col.city")}
                  </th>
                  <th className="w-[18.25%] px-1 py-2 text-right font-medium">
                    {t("onboarding.city.col.grid")}
                  </th>
                  <th className="w-[18.25%] px-1 py-2 text-right font-medium">
                    {t("onboarding.city.col.rent")}
                  </th>
                  <th className="w-[18.25%] px-1 py-2 text-right font-medium">
                    {t("onboarding.city.col.ambient")}
                  </th>
                  <th className="w-[18.25%] px-2 py-2 text-right font-medium">
                    {t("onboarding.city.col.market")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {cities.map((city) => {
                  const selected = city.id === selectedCity.id;
                  return (
                    <tr
                      key={city.id}
                      onClick={() => onSelectCity(city.id)}
                      className={cn(
                        "cursor-pointer border-t border-border transition-colors",
                        selected ? "bg-primary/10" : "hover:bg-muted/60",
                      )}
                    >
                      <td className="px-2 py-2">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelectCity(city.id);
                          }}
                          aria-pressed={selected}
                          aria-label={t("onboarding.city.selectedAria", {
                            city: city.name,
                          })}
                          className="flex w-full min-w-0 items-center gap-1.5 rounded-sm text-left text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-1.5 shrink-0 rounded-full",
                              selected ? "bg-primary" : "bg-border",
                            )}
                          />
                          <span className="truncate">{city.name}</span>
                        </button>
                      </td>
                      <td className="px-1 py-2 text-right">
                        <Mono className="text-[11px]">{formatNumber(city.tariff, 2)}</Mono>
                      </td>
                      <td className="px-1 py-2 text-right">
                        <Mono className="text-[11px]">{formatNumber(city.rent, 0)}</Mono>
                      </td>
                      <td className="px-1 py-2 text-right">
                        <Mono className="text-[11px]">{formatNumber(city.ambientC, 0)}</Mono>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <Mono className="text-[11px]">{formatNumber(city.market, 1)}</Mono>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-auto pt-4">
            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={onConfirm}
              disabled={!selectedCity}
            >
              <MapPin size={16} weight="fill" />
              {t("onboarding.city.confirm", { city: selectedCity.name })}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
