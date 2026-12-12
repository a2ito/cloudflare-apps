import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** 旧版の src/app/robots.ts と同じ内容を、静的ファイル public/robots.txt として配る */
const robots = readFileSync(
  join(process.cwd(), "public", "robots.txt"),
  "utf8",
);

/** robots.txt を「User-Agent の並び」と「その規則」のグループに分ける（# の行は読み飛ばす） */
function groups(text: string): { agents: string[]; rules: string[] }[] {
  const result: { agents: string[]; rules: string[] }[] = [];
  let current: { agents: string[]; rules: string[] } | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const [key, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (key.toLowerCase() === "user-agent") {
      if (!current || current.rules.length > 0) {
        current = { agents: [], rules: [] };
        result.push(current);
      }
      current.agents.push(value);
    } else if (current) {
      current.rules.push(`${key.toLowerCase()}: ${value}`);
    }
  }
  return result;
}

describe("robots.txt", () => {
  const parsed = groups(robots);

  it("AI のクローラにはすべてのパスをたどらせない", () => {
    const ai = parsed.find((g) => g.agents.includes("GPTBot"));
    expect(ai?.agents).toEqual(
      expect.arrayContaining(["GPTBot", "ClaudeBot", "CCBot"]),
    );
    expect(ai?.rules).toEqual(["disallow: /"]);
  });

  it("それ以外のクローラ（検索エンジン）には公開する", () => {
    const rest = parsed.find((g) => g.agents.includes("*"));
    expect(rest?.rules).toContain("allow: /");
  });

  it("管理画面はどのクローラにもたどらせない", () => {
    const rest = parsed.find((g) => g.agents.includes("*"));
    expect(rest?.rules).toContain("disallow: /admin");
  });
});
