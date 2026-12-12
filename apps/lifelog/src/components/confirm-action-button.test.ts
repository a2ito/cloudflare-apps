import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * DOM を動かすテストは持てない（テストは node 環境で走る）ので、
 * 壊れると気づきにくい約束だけをソースで守る。
 */
const read = (name: string): string =>
  readFileSync(join(process.cwd(), "src/components", name), "utf8");

describe("確認つきの操作ボタン", () => {
  const source = read("confirm-action-button.tsx");

  it("確認ダイアログで断られたら何も送らない", () => {
    expect(source).toMatch(/if \(!window\.confirm\(message\)\) return;/);
  });

  it("断られたとき・通信に失敗したときは画面にメッセージを出す（未処理の rejection にしない）", () => {
    expect(source).toMatch(
      /if \(!reply\.ok\) setError\(reply\.error\.message\)/,
    );
    expect(source).toMatch(/catch \(e\)/);
    expect(source).toMatch(/<ErrorMessage message=\{error\} \/>/);
  });
});

describe("日記のフォーム", () => {
  const source = read("entry-form.tsx");

  it("ハイドレーションが済むまで送信ボタンを無効にする（済む前に送ると標準の GET 送信で入力が消える）", () => {
    expect(source).toContain("useHydrated()");
    expect(source).toMatch(/disabled=\{!hydrated\}/);
  });

  it("保存の失敗は画面に出す（throwOnError: false）", () => {
    expect(source).toContain("throwOnError: false");
    expect(source).toMatch(/form\.error && <ErrorMessage/);
  });
});
