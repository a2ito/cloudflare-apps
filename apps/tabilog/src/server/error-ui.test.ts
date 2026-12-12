import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 原因の分からない 404 や無反応が報告されたとき、手がかりが何も残らなかった。
 * 失敗したときに「何が起きたか」を画面に出す約束をソースで守る。
 */
const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("見つからないときの画面（_not-found）", () => {
  const source = read("src/pages/_not-found.tsx");

  it("素のフレームワークの 404 と見分けが付く（アプリの言葉で説明する）", () => {
    expect(source).toContain("見つかりませんでした");
    expect(source).toMatch(/削除|古い/);
  });

  it("戻る手段を出す", () => {
    expect(source).toContain('href="/"');
  });
});

describe("表示に失敗したときの画面（_error）", () => {
  const source = read("src/pages/_error.tsx");

  it("Void の ErrorPageProps を受け取る", () => {
    expect(source).toContain("ErrorPageProps");
  });

  it("報告に使える手がかりを出す（内容・状態・時刻）", () => {
    expect(source).toContain("error.message");
    expect(source).toContain("error.status");
    expect(source).toContain("toLocaleString");
  });

  it("やり直し（loader の読み直し）と再読み込みの両方を出す", () => {
    expect(source).toContain("router.refresh()");
    expect(source).toContain("window.location.reload()");
  });

  it("レイアウトの外に自前の html と body を持たない（ヘッダーを残したまま出す）", () => {
    expect(source).not.toContain("<html");
    expect(existsSync(join(process.cwd(), "src/pages/global-error.tsx"))).toBe(
      false,
    );
  });
});

describe("画面に出すエラーの知らせ", () => {
  const source = read("src/components/error-banner.tsx");

  it("JavaScript のエラーと、拾われなかった失敗の両方を捕まえる", () => {
    expect(source).toContain('addEventListener("error"');
    expect(source).toContain('addEventListener("unhandledrejection"');
  });

  it("画像の読み込み失敗のような雑音は拾わない", () => {
    expect(source).toMatch(/if \(!event\.error && !event\.message\) return;/);
  });

  it("離れるときに後始末する", () => {
    expect(source).toContain('removeEventListener("error"');
    expect(source).toContain('removeEventListener("unhandledrejection"');
  });

  it("レイアウトに置かれている（どの画面でも出る）", () => {
    expect(read("src/pages/layout.tsx")).toContain("<ErrorBanner />");
  });
});

describe("Service Worker の登録", () => {
  const source = read("src/components/service-worker.tsx");

  it("本番でだけ登録し、開発中は残っている登録とキャッシュを消す", () => {
    expect(source).toContain("import.meta.env.PROD");
    expect(source).toContain('register("/sw.js")');
    expect(source).toContain("unregister()");
  });

  it("レイアウトに置かれている", () => {
    expect(read("src/pages/layout.tsx")).toContain(
      "<ServiceWorkerRegistrar />",
    );
  });
});
