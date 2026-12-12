import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildManifest, findGame, GAMES, headForPath } from "./games";

const fromApp = (path: string): string =>
  fileURLToPath(new URL(`../../${path}`, import.meta.url));
const exists = (path: string): boolean => existsSync(fromApp(path));

describe("ゲームの一覧", () => {
  it("パスが重ならない", () => {
    const paths = GAMES.map(({ path }) => path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it.each(GAMES.map(({ path }) => path))(
    "%s のページ・CSS・アイコンがそろっている",
    (path) => {
      const name = path.slice(1);
      expect(exists(`src/pages/${name}/index.tsx`)).toBe(true);
      expect(exists(`src/pages/${name}/layout.tsx`)).toBe(true);
      expect(exists(`src/pages/${name}/globals.css`)).toBe(true);
      const icon = findGame(path)?.head.icon;
      expect(icon && exists(`public${icon.href}`)).toBe(true);
    },
  );

  it("pages/ の直下に動的ルートを置かない（静的ファイルが先に拾われて 404 になる）", () => {
    // /[game] のようなルートがあると /robots.txt や /sw.js まで拾われる。ゲームごとにページを分けている
    const entries = readdirSync(fromApp("src/pages"));
    expect(entries.filter((name) => /[[(]/.test(name))).toEqual([]);
  });

  it("pages/ の直下には一覧のゲームだけがある", () => {
    const dirs = readdirSync(fromApp("src/pages"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `/${entry.name}`);
    expect(dirs.toSorted()).toEqual(GAMES.map(({ path }) => path).toSorted());
  });
});

describe("findGame", () => {
  it("ゲームのパスと、その下のパスを引ける", () => {
    expect(findGame("/klondike")?.name).toBe("Klondike");
    expect(findGame("/english-vocabulary-quiz/result")?.name).toBe(
      "English Vocabulary Quiz",
    );
  });

  it("前方一致だけの別のパスは引かない", () => {
    expect(findGame("/klondike2")).toBeUndefined();
    expect(findGame("/")).toBeUndefined();
  });
});

describe("headForPath", () => {
  it("トップページはサイト名と 2 つのアイコンを出す", () => {
    const head = headForPath("/");
    expect(head?.title).toBe("a2ito games");
    expect(head?.link?.filter(({ rel }) => rel === "icon")).toHaveLength(2);
  });

  it("ゲームごとに言語・タイトル・body の class を返す", () => {
    const klondike = headForPath("/klondike");
    expect(klondike?.htmlAttrs).toEqual({ lang: "en" });
    expect(klondike?.title).toBe("Klondike Solitaire");
    expect(klondike?.bodyAttrs?.class).toContain("dark:bg-gray-900");
    expect(headForPath("/2048")?.htmlAttrs).toEqual({ lang: "ja" });
  });

  it("どのゲームからでも同じ PWA の名前とアイコンになる", () => {
    for (const path of ["/", ...GAMES.map((game) => game.path)]) {
      const head = headForPath(path);
      expect(head?.meta).toContainEqual({
        name: "apple-mobile-web-app-title",
        content: "a2ito games",
      });
      expect(head?.link).toContainEqual(
        expect.objectContaining({
          rel: "apple-touch-icon",
          href: "/icons/apple-touch-icon.png",
        }),
      );
    }
  });

  it("ゲームでもトップでもないパスには何も足さない", () => {
    expect(headForPath("/nothing")).toBeUndefined();
  });
});

describe("マニフェスト", () => {
  const manifest = buildManifest();

  it("起動するとトップページが開く", () => {
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
  });

  it("shortcuts は一覧のゲームと同じ", () => {
    expect(manifest.shortcuts).toEqual(
      GAMES.map(({ name, path }) => ({ name, url: path })),
    );
  });

  it.each(manifest.icons.map(({ src }) => src))(
    "アイコン %s が public にある",
    (src) => {
      expect(exists(`public${src}`)).toBe(true);
    },
  );
});

describe("Service Worker", () => {
  const sw = readFileSync(fromApp("public/sw.js"), "utf8");

  it("Void のビルドが出すアセット（/assets/）をキャッシュ優先にする", () => {
    expect(sw).toContain('"/assets/"');
    expect(sw).not.toContain("/_next/");
  });

  it("klondike のカード 52 枚が public にある", () => {
    expect(
      readdirSync(fromApp("public/klondike/cards")).length,
    ).toBeGreaterThanOrEqual(52);
  });
});
