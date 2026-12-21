import type { Locale } from "@/i18n";

const usd0 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const usd2 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export interface MoneyOptions {
  decimals?: 0 | 2;
  signed?: boolean;
}

export function formatMoney(value: number, options: MoneyOptions = {}): string {
  const { decimals = 0, signed = false } = options;
  const safe = Math.abs(value) < 0.005 ? 0 : value;
  const abs = Math.abs(safe);
  const text = decimals === 2 ? usd2.format(abs) : usd0.format(abs);
  if (safe < 0) return `-${text}`;
  if (signed && safe > 0) return `+${text}`;
  return text;
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "∞";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "∞";
  return `${formatNumber(value * 100, decimals)}%`;
}

const MONTHS: Record<Locale, readonly string[]> = {
  en: [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ],
  id: [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ],
};

/**
 * Game date: day 1 is January 2027, 30 days per month, 12 months per year.
 * Render-only helper; the engine keeps the raw day number.
 */
export function formatGameDate(day: number, locale: Locale = "en"): string {
  const index = Math.max(0, Math.floor(day) - 1);
  const months = Math.floor(index / 30);
  const year = 2027 + Math.floor(months / 12);
  const month = ((months % 12) + 12) % 12;
  const names = MONTHS[locale] ?? MONTHS.en;
  return `${names[month]} ${year}`;
}
