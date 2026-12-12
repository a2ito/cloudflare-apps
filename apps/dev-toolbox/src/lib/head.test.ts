import { describe, expect, it } from "vitest";
import { buildHead } from "./head";
import type { Shell } from "./shell";

const shell: Shell = {
  lang: "en",
  appTitle: "Utilities",
  appDescription: "Useful utilities for software engineers",
  utilitiesLabel: "Utilities",
  backToHome: "Back",
  tools: [],
};

describe("buildHead", () => {
  const head = buildHead(shell, "/en/tools/jwt-decoder");

  it("タイトルは全画面でアプリ名で、テンプレートは付けない", () => {
    expect(head.title).toBe("Utilities");
    expect(head.titleTemplate).toBe("");
  });

  it("言語に合わせた og:locale と、そのページ自身の canonical を出す", () => {
    expect(head.meta).toContainEqual({
      property: "og:locale",
      content: "en_US",
    });
    expect(head.link).toContainEqual({
      rel: "canonical",
      href: "/en/tools/jwt-decoder",
    });
  });

  it("ja と en の alternate を出す", () => {
    expect(head.link).toContainEqual({
      rel: "alternate",
      hreflang: "ja",
      href: "/ja",
    });
    expect(head.link).toContainEqual({
      rel: "alternate",
      hreflang: "en",
      href: "/en",
    });
  });
});
