import { describe, expect, it } from "vitest";
import { getPreferredLocale } from "./config";
import en from "./messages/en";
import ja from "./messages/ja";

describe("getPreferredLocale", () => {
  it("Accept-Language が無ければ既定の ja", () => {
    expect(getPreferredLocale(null)).toBe("ja");
    expect(getPreferredLocale("")).toBe("ja");
  });

  it("対応言語のうち、書かれた順で先に出たものを選ぶ", () => {
    expect(getPreferredLocale("en-US,en;q=0.9,ja;q=0.8")).toBe("en");
    expect(getPreferredLocale("fr-FR,ja;q=0.9,en;q=0.8")).toBe("ja");
  });

  it("地域つきの言語タグは言語だけで見る", () => {
    expect(getPreferredLocale("EN-gb")).toBe("en");
  });

  it("対応言語が無ければ ja", () => {
    expect(getPreferredLocale("fr-FR,de;q=0.9")).toBe("ja");
  });
});

describe("messages", () => {
  const keysOf = (value: unknown, prefix = ""): string[] =>
    typeof value === "object" && value !== null
      ? Object.entries(value).flatMap(([key, child]) =>
          keysOf(child, `${prefix}${key}.`),
        )
      : [prefix];

  it("ja と en の文言の項目が揃っている", () => {
    expect(keysOf(en).sort()).toEqual(keysOf(ja).sort());
  });
});
