import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./markdown";

describe("renderMarkdown", () => {
  it("DOM が無く無害化できない環境では、生の HTML を返さず空にする", () => {
    expect(renderMarkdown(`# a\n\n<img src=x onerror="alert(1)">`)).toBe("");
  });
});
