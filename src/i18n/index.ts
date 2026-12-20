import type { Notice } from "../game/types";
import { en, type MessageKey } from "./en";
import { id } from "./id";

export type { MessageKey } from "./en";

export type Locale = "en" | "id";

export const LOCALES: readonly Locale[] = ["en", "id"];

const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = { en, id };

let currentLocale: Locale = "en";

export function setLocale(locale: Locale): void {
  currentLocale = LOCALES.includes(locale) ? locale : "en";
}

export function getLocale(): Locale {
  return currentLocale;
}

/**
 * Translate a flat key and fill {placeholders}. The only entry point for UI
 * copy. A missing key falls back to English and warns in development.
 */
export function t(
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const dict = DICTIONARIES[currentLocale] ?? en;
  let template: string | undefined = dict[key];
  if (template === undefined) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[i18n] Missing ${currentLocale} key: ${key}`);
    }
    template = en[key];
  }
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? String(params[name])
      : match,
  );
}

/** Render an engine notice. Notice keys are stored without the "notice." prefix. */
export function noticeText(notice: Pick<Notice, "key" | "params">): string {
  return t(`notice.${notice.key}` as MessageKey, notice.params);
}
