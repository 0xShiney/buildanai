"use client";

import { ArrowsClockwise } from "@phosphor-icons/react";
import { BrandLogo, LOGO_ICON_COMPONENTS, getLogoIcon } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import {
  ACCENT_COLORS,
  BRAND_SHAPES,
  LOGO_ICONS,
} from "@/data/continents";
import type { ShapeId } from "@/game";
import { t, type MessageKey } from "@/i18n";
import { cn } from "@/lib/utils";
import { getAccent, type OnboardingDraft } from "./draft";

interface LogoStepProps {
  draft: OnboardingDraft;
  onChange: (patch: Partial<OnboardingDraft>) => void;
  onRoll: () => void;
}

function ShapeGlyph({ shape, className }: { shape: ShapeId; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block size-3 bg-current", className)}
      style={{
        borderRadius: shape === "circle" ? "9999px" : shape === "square" ? "3px" : 0,
        clipPath:
          shape === "hexagon"
            ? "polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0% 50%)"
            : undefined,
      }}
    />
  );
}

export function LogoStep({ draft, onChange, onRoll }: LogoStepProps) {
  const accent = getAccent(draft.colorId);

  return (
    <section className="flex flex-1 flex-col justify-center py-4 sm:py-8">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("onboarding.logo.title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("onboarding.logo.desc")}
        </p>

        <div className="mt-7 grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="surface flex flex-col items-center justify-center gap-4 p-6">
            <div
              role="img"
              aria-label={t("onboarding.logo.preview")}
              className="flex size-32 items-center justify-center"
            >
              <BrandLogo
                shape={draft.shape}
                icon={draft.icon}
                color={accent.value}
                size={112}
              />
            </div>
            <div className="text-center">
              <p className="max-w-[200px] truncate text-sm font-medium">
                {draft.name || t("onboarding.company.placeholder")}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("onboarding.logo.preview")}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRoll}
              aria-label={t("onboarding.logo.rollAria")}
            >
              <ArrowsClockwise size={14} />
              {t("common.roll")}
            </Button>
          </div>

          <div className="flex flex-col gap-4">
            <fieldset className="surface p-4">
              <legend className="px-1 text-xs font-medium text-muted-foreground">
                {t("onboarding.logo.shape")}
              </legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {BRAND_SHAPES.map((shape) => {
                  const selected = draft.shape === shape;
                  return (
                    <Button
                      key={shape}
                      type="button"
                      variant="outline"
                      aria-pressed={selected}
                      onClick={() => onChange({ shape })}
                      className={cn(
                        "justify-start gap-2",
                        selected && "border-primary bg-primary/10 text-foreground hover:bg-primary/15",
                      )}
                    >
                      <ShapeGlyph shape={shape} />
                      {t(`shape.${shape}`)}
                    </Button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="surface p-4">
              <legend className="px-1 text-xs font-medium text-muted-foreground">
                {t("onboarding.logo.color")}
              </legend>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {ACCENT_COLORS.map((color) => {
                  const selected = draft.colorId === color.id;
                  const label = t(`color.${color.id}` as MessageKey);
                  return (
                    <button
                      key={color.id}
                      type="button"
                      aria-label={label}
                      title={label}
                      aria-pressed={selected}
                      onClick={() => onChange({ colorId: color.id })}
                      className={cn(
                        "size-8 rounded-md border border-border outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                        selected && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                      )}
                      style={{ backgroundColor: color.value }}
                    />
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="surface p-4">
              <legend className="px-1 text-xs font-medium text-muted-foreground">
                {t("onboarding.logo.icon")}
              </legend>
              <div className="mt-2 grid grid-cols-6 gap-2">
                {LOGO_ICONS.map((iconId) => {
                  const IconComponent = LOGO_ICON_COMPONENTS[iconId] ?? getLogoIcon(iconId);
                  const selected = draft.icon === iconId;
                  const label = t(`logo.icon.${iconId}` as MessageKey);
                  return (
                    <button
                      key={iconId}
                      type="button"
                      aria-label={label}
                      title={label}
                      aria-pressed={selected}
                      onClick={() => onChange({ icon: iconId })}
                      className={cn(
                        "flex aspect-square items-center justify-center rounded-md border border-border bg-background text-muted-foreground outline-none transition-colors hover:border-input hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                        selected &&
                          "border-primary bg-primary/10 text-primary hover:border-primary hover:text-primary",
                      )}
                    >
                      <IconComponent size={19} weight={selected ? "fill" : "regular"} />
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </div>
      </div>
    </section>
  );
}
