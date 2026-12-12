import { describe, expect, it } from "vitest";
import { splitUrls } from "./linkify";

describe("splitUrls", () => {
  it("URL だけを切り出す", () => {
    expect(splitUrls("見る https://example.com/a?b=1 を")).toEqual([
      { type: "text", text: "見る " },
      { type: "url", url: "https://example.com/a?b=1" },
      { type: "text", text: " を" },
    ]);
  });
  it("文末の句読点や括弧は URL に含めない", () => {
    expect(splitUrls("（https://example.com）。")).toEqual([
      { type: "text", text: "（" },
      { type: "url", url: "https://example.com" },
      { type: "text", text: "）。" },
    ]);
    expect(splitUrls("see https://example.com/x.")).toEqual([
      { type: "text", text: "see " },
      { type: "url", url: "https://example.com/x" },
      { type: "text", text: "." },
    ]);
  });
  it("javascript: などはリンクにしない", () => {
    expect(splitUrls("javascript:alert(1)")).toEqual([
      { type: "text", text: "javascript:alert(1)" },
    ]);
  });
  it("URL が無ければ文字だけ", () => {
    expect(splitUrls("abc")).toEqual([{ type: "text", text: "abc" }]);
    expect(splitUrls("")).toEqual([]);
  });
});
