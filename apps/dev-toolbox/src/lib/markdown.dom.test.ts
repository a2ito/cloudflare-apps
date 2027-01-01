// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./markdown";

/** 差し込んだあとの DOM で確かめる（文字列の比較だと、書き方の違いを見落とす） */
const render = (markdown: string): HTMLElement => {
  const host = document.createElement("div");
  host.innerHTML = renderMarkdown(markdown);
  return host;
};

describe("renderMarkdown（ブラウザ）", () => {
  it("普通の Markdown はそのまま表示する", () => {
    const host = render(
      "# 見出し\n\n[link](https://example.com)\n\n- [x] 済み\n\n|a|\n|-|\n|1|\n\n```ts\nconst a = 1;\n```",
    );
    expect(host.querySelector("h1")?.textContent).toBe("見出し");
    expect(host.querySelector("a")?.getAttribute("href")).toBe(
      "https://example.com",
    );
    expect(host.querySelector("input[type=checkbox]")).not.toBeNull();
    expect(host.querySelector("table td")?.textContent).toBe("1");
    expect(host.querySelector("pre code")?.textContent).toContain("const a");
  });

  it.each([
    '<img src="x" onerror="alert(1)">',
    "<script>alert(1)</script>",
    '<svg onload="alert(1)"></svg>',
    '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
    "[x](javascript:alert(1))",
    '<a href="java&#10;script:alert(1)">x</a>',
  ])("スクリプトが動くものを残さない: %s", (markdown) => {
    const host = render(markdown);
    expect(host.querySelector("script, svg, iframe")).toBeNull();
    for (const element of host.querySelectorAll("*")) {
      for (const { name, value } of element.attributes) {
        expect(name).not.toMatch(/^on/);
        expect(value).not.toMatch(/script:/);
      }
    }
  });

  it("画面を覆う偽の入力欄を作れない", () => {
    const host = render(
      '<style>body{display:none}</style><form action="https://example.com"><div class="fixed inset-0" style="position:fixed"><textarea></textarea><button>x</button></div></form>',
    );
    expect(
      host.querySelector("style, form, textarea, button, [class], [style]"),
    ).toBeNull();
  });
});
