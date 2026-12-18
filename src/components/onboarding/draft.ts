import {
  ACCENT_COLORS,
  BRAND_SHAPES,
  COMPANY_PREFIXES,
  COMPANY_SUFFIXES,
  LOGO_ICONS,
  type ContinentId,
} from "@/data/continents";
import type { ShapeId } from "@/game";
import { pickOne } from "@/lib/random";

export interface OnboardingDraft {
  name: string;
  prefix: string;
  suffix: string;
  prefixLocked: boolean;
  suffixLocked: boolean;
  shape: ShapeId;
  icon: string;
  colorId: string;
  continent: ContinentId | null;
  cityId: string | null;
}

function pickDifferent<T>(items: readonly T[], current: T): T {
  return items.length < 2 ? items[0] : pickOne(items.filter((item) => item !== current));
}

export function createInitialDraft(): OnboardingDraft {
  const prefix = pickOne(COMPANY_PREFIXES);
  const suffix = pickOne(COMPANY_SUFFIXES);
  const shape = pickOne(BRAND_SHAPES);
  const icon = pickOne(LOGO_ICONS);
  const color =
    ACCENT_COLORS[Math.floor(Math.random() * ACCENT_COLORS.length)] ??
    ACCENT_COLORS[0];
  return {
    name: `${prefix} ${suffix}`,
    prefix,
    suffix,
    prefixLocked: false,
    suffixLocked: false,
    shape,
    icon,
    colorId: color.id,
    continent: null,
    cityId: null,
  };
}

/** Reroll unlocked halves of the name. Locked halves stay put. */
export function rollDraftName(draft: OnboardingDraft): Partial<OnboardingDraft> {
  const prefix = draft.prefixLocked
    ? draft.prefix
    : pickDifferent(COMPANY_PREFIXES, draft.prefix);
  const suffix = draft.suffixLocked
    ? draft.suffix
    : pickDifferent(COMPANY_SUFFIXES, draft.suffix);
  return {
    prefix,
    suffix,
    name:
      draft.prefixLocked && draft.suffixLocked ? draft.name : `${prefix} ${suffix}`,
  };
}

/** Randomize shape, icon, and accent color together. */
export function rollDraftLogo(draft: OnboardingDraft): Partial<OnboardingDraft> {
  const color = pickDifferent(ACCENT_COLORS, getAccent(draft.colorId));
  return {
    shape: pickOne(BRAND_SHAPES),
    icon: pickDifferent(LOGO_ICONS, draft.icon),
    colorId: color.id,
  };
}

export function getAccent(colorId: string) {
  return ACCENT_COLORS.find((item) => item.id === colorId) ?? ACCENT_COLORS[0];
}
