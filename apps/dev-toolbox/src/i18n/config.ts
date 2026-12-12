// src/i18n/config.ts
export const locales = ["ja", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ja";

export function isLocale(lang: string): lang is Locale {
  return locales.includes(lang as Locale);
}

/**
 * Accept-Language（例: "ja,en-US;q=0.9,en;q=0.8"）から、対応している言語の最初のものを選ぶ。
 * q 値は見ず、書かれた順で先に出た対応言語を取る（旧版の挙動のまま）。無ければ既定の言語
 */
export function getPreferredLocale(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return defaultLocale;

  for (const tag of acceptLanguage.split(",")) {
    const base = tag.split(";")[0].toLowerCase().split("-")[0];
    if (isLocale(base)) return base;
  }
  return defaultLocale;
}
