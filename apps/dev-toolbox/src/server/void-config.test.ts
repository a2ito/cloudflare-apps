import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * void deploy はスキーマのずれを確かめるとき、アプリのフォルダだけを写して void.config.ts を読む。
 * アプリの外を参照していると、そこで見つからずにデプロイが止まる（CI とビルドは通るので、
 * マージ後の本番デプロイで初めて分かる）。
 */
const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

/** コメントを除いたうえで、"../" で始まる文字列リテラル（import・export・require のどれでも）を集める */
const parentSpecifiers = (source: string): string[] => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  return [...code.matchAll(/["'](\.\.\/[^"']*)["']/g)].map((match) => match[1]);
};

describe("void.config.ts", () => {
  it("アプリのフォルダの外を参照しない", () => {
    // void.config.ts はアプリ直下なので "../" はすべて外
    expect(parentSpecifiers(read("../../void.config.ts"))).toEqual([]);
  });

  it("公開ホスト名を持ち、atomic デプロイを使わない", () => {
    const config = read("../../void.config.ts");
    expect(config).toContain('const APP_HOSTNAME = "toolbox.a2ito.work";');
    expect(config).not.toMatch(/mode:\s*["']atomic["']/);
  });
});

describe("robots.txt", () => {
  const robots = read("../../public/robots.txt");

  it("AI のクローラだけを断り、検索エンジンには公開したまま", () => {
    expect(robots).toContain("User-Agent: GPTBot\n");
    expect(robots).toContain("Disallow: /\n\nUser-Agent: *\nAllow: /");
  });

  it("サイトマップの場所を絶対 URL で示す（仕様上、絶対 URL が要る）", () => {
    expect(robots).toContain("Sitemap: https://toolbox.a2ito.work/sitemap.xml");
  });
});
