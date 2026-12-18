import type { Notice } from "../game/types";
import { en, type MessageKey } from "./en";

export type { MessageKey } from "./en";

export const locale = "en";

/**
 * Translate a flat key and fill {placeholders}. The only entry point for UI
 * copy. A later milestone adds id.ts and switches the dictionary here.
 */
export function t(
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const template: string = en[key];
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
