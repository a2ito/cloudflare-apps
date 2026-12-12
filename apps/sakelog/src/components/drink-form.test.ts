import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORY_DEFS } from "@/lib/categories";
import { RATING_AXES } from "@/lib/ratings";

/**
 * フォームは DOM を動かすテストを持てない（テストは node 環境で走る）ので、
 * サーバ側の受け口とずれると黙って値が落ちる箇所だけをソースで守る。
 * 欄の名前と送る値の対応は src/lib/drink-form.test.ts が見る。
 */
const source = readFileSync(
  join(process.cwd(), "src/components/drink-form.tsx"),
  "utf8",
);

describe("記録のフォーム", () => {
  it("サーバ側が受け取る項目をすべて欄にする", () => {
    for (const name of [
      "name",
      "maker",
      "category",
      "style",
      "year",
      "abv",
      "ingredients",
      "country",
      "region",
      "price",
      "priceCurrency",
      "shop",
      "shopUrl",
      "drunkAt",
      "note",
    ]) {
      expect(source, `${name} の入力欄がありません`).toContain(
        `bind("${name}")`,
      );
    }
  });

  it("評価はすべての軸を出す（軸を足したときの付け忘れを防ぐ）", () => {
    // 軸は一覧から組み立てているので、その組み立てが残っていることを見る
    expect(source).toContain("RATING_AXES.map");
    expect(source).toContain("bind(ratingFieldName(axis.key))");
    expect(RATING_AXES.length).toBeGreaterThan(0);
  });

  it("種類と、種類ごとの入力欄は定義から組み立てる", () => {
    expect(source).toContain("CATEGORY_DEFS.map");
    // 固有項目は def.fields をたどって出す（種類を足しても直す場所が増えない）
    expect(source).toContain("def.fields.map");
    expect(source).toContain("<SpecificInput");
  });

  it("種類を選び直すと入力欄が切り替わる（選んだ種類をフォームの状態から引く）", () => {
    expect(source).toContain("categoryDef(data.category)");
  });

  it("候補は種類ごとの定義から出す", () => {
    expect(source).toContain("def.ingredients.map");
    expect(source).toContain("def.styles.map");
    // 定義が空でない種類が実際にある（このテスト自体の前提）
    expect(
      CATEGORY_DEFS.filter((c) => c.ingredients.length > 0).length,
    ).toBeGreaterThan(3);
  });

  it("新規と編集で送り先を分ける（編集は ID を URL のパラメータで渡す）", () => {
    expect(source).toContain('"/drinks/new"');
    expect(source).toContain('"/drinks/[id]/edit"');
    expect(source).toContain("params: { id: String(drink.id) }");
  });

  it("写真は縮小してから送る入力欄を使い、選んだ File をフォームの状態に入れる", () => {
    expect(source).toContain('setData("photos", files)');
  });

  it("入力の誤り（422）と通信の失敗を画面に出す", () => {
    expect(source).toContain("throwOnError: false");
    expect(source).toContain("form.error.message");
  });

  it("ハイドレーションが済むまで送信ボタンを無効にする（入力が消えるのを防ぐ）", () => {
    expect(source).toContain("useHydrated()");
    expect(source).toContain("disabled={!hydrated}");
  });
});
