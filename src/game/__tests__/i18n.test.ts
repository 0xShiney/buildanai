import { describe, expect, it, vi } from "vitest";
import { en, type MessageKey } from "../../i18n/en";
import { id } from "../../i18n/id";
import { getLocale, LOCALES, noticeText, setLocale, t } from "../../i18n";

const enKeys = Object.keys(en) as MessageKey[];
const idKeys = Object.keys(id) as MessageKey[];

describe("i18n locales", () => {
  it("defaults to English", () => {
    expect(getLocale()).toBe("en");
    expect(LOCALES).toEqual(["en", "id"]);
  });

  it("has the same keys in English and Indonesian", () => {
    expect([...idKeys].sort()).toEqual([...enKeys].sort());
    expect(idKeys.length).toBe(enKeys.length);
  });

  it("has a non-empty value for every key in both locales", () => {
    for (const key of enKeys) {
      expect(en[key].trim().length, `en ${key}`).toBeGreaterThan(0);
      expect(id[key]?.trim().length, `id ${key}`).toBeGreaterThan(0);
    }
  });

  it("keeps the same {placeholders} in both locales", () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const key of enKeys) {
      expect(placeholders(id[key] ?? ""), `placeholders ${key}`).toEqual(
        placeholders(en[key]),
      );
    }
  });

  it("actually translates most keys instead of copying English", () => {
    // The rest are product names and technical terms that stay in English.
    const translated = enKeys.filter((key) => id[key] !== en[key]).length;
    expect(translated / enKeys.length).toBeGreaterThan(0.78);
  });

  it("switches the live locale and fills placeholders", () => {
    setLocale("id");
    expect(getLocale()).toBe("id");
    expect(t("nav.staff")).toBe("Tim");
    expect(t("hud.utilization", { demand: 3, capacity: 8 })).toBe("3 / 8");
    setLocale("en");
    expect(t("nav.staff")).toBe("Staff");
  });

  it("falls back to English and warns in dev when a key is missing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broken = id as Record<string, string>;
    const key = "nav.hq" as MessageKey;
    const saved = broken[key];
    delete broken[key];
    try {
      setLocale("id");
      expect(t(key)).toBe(en[key]);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(key));
    } finally {
      broken[key] = saved;
      setLocale("en");
      warn.mockRestore();
    }
  });

  it("renders engine notices through the active locale", () => {
    setLocale("id");
    expect(noticeText({ key: "loan.gameOver", params: {} })).toBe(id["notice.loan.gameOver"]);
    setLocale("en");
    expect(noticeText({ key: "loan.gameOver", params: {} })).toBe(en["notice.loan.gameOver"]);
  });
});
