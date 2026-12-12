import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LANGS } from "@/i18n/lang";
import { pageHead, pageProps } from "./lang-page";

const exists = (path: string): boolean =>
  existsSync(fileURLToPath(new URL(path, import.meta.url)));

describe("言語ごとのページ", () => {
  it.each(LANGS)("%s のページと文言がそろっている", (lang) => {
    expect(exists(`../pages/${lang}.tsx`)).toBe(true);
    expect(exists(`../pages/${lang}.server.ts`)).toBe(true);
    expect(exists(`../locales/${lang}/common.json`)).toBe(true);
  });

  it("/[lang] の動的ルートにしない（静的ファイルが先に拾われて 404 になる）", () => {
    expect(exists("../pages/[lang].tsx")).toBe(false);
  });

  it("head に canonical と全言語の alternate を出す", () => {
    const head = pageHead("en", pageProps("en"));
    expect(head.title).toBe("Daily Word Wordle");
    expect(head.link).toContainEqual({ rel: "canonical", href: "/en" });
    expect(head.link).toContainEqual({
      rel: "alternate",
      href: "/ja",
      hreflang: "ja",
    });
  });
});
