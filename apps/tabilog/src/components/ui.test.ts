import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ボタンは DOM を動かすテストを持てない（テストは node 環境で走る）ので、
 * 「押したあと反応が無いように見える」のを防ぐ約束だけソースで守る。
 */
const source = readFileSync(
  join(process.cwd(), "src/components/ui.tsx"),
  "utf8",
);
const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
// ぐるぐる本体は、ui.tsx と link-pending.tsx の循環 import を避けるため別ファイルにある
const spinnerSource = read("src/components/spinner.tsx");
const linkPending = read("src/components/link-pending.tsx");

describe("処理中の表示", () => {
  it("ぐるぐるは回る（animate-spin を持つ）", () => {
    expect(spinnerSource).toMatch(/function Spinner[\s\S]*?animate-spin/);
  });

  it("ぐるぐるは読み上げから隠す（文字側が状態を伝える）", () => {
    expect(spinnerSource).toMatch(/function Spinner[\s\S]*?aria-hidden="true"/);
  });

  it("送信するボタンは処理中にぐるぐるを出し、押せなくする（二重送信を防ぐ）", () => {
    const button = source.match(/function SubmitButton[\s\S]*?\n}\n/)?.[0];
    expect(button).toMatch(/pending \? \([\s\S]*?<Spinner/);
    expect(button).toContain("disabled={pending || disabled}");
  });

  it("サムネ変更・削除のボタンも処理中にぐるぐるを出し、押せなくする", () => {
    const button = source.match(/function ActionButton[\s\S]*?\n}\n/)?.[0];
    expect(button).toContain("{pending && <Spinner");
    expect(button).toContain("disabled={pending}");
  });
});

describe("操作の失敗の表示", () => {
  const button = source.match(/function ActionButton[\s\S]*?\n}\n/)?.[0] ?? "";

  it("断られたとき（reply.ok が false）と通信失敗（throw）の両方を画面に出す", () => {
    expect(button).toContain("if (!reply.ok) setError(reply.error.message)");
    expect(button).toMatch(/catch \(e\) \{[\s\S]*?setError\(/);
  });

  it("エラーは role=alert で出す", () => {
    expect(source).toMatch(/function ErrorMessage[\s\S]*?role="alert"/);
    expect(button).toContain("<ErrorMessage");
  });

  it("取り消せない操作は確認してから呼ぶ", () => {
    expect(button).toContain("window.confirm(confirmMessage)");
  });
});

describe("遷移中のリンクの反応", () => {
  it("Void の Link が渡す pending を受ける（useLinkStatus は使わない）", () => {
    expect(linkPending).toContain("pending: boolean");
    expect(linkPending).not.toContain("useLinkStatus");
    expect(source).toMatch(/\{\(\{ pending \}\) => \(/);
  });

  it("場所を常に確保して、出入りで文字がずれないようにする", () => {
    expect(linkPending).toMatch(/h-4 w-4/);
    expect(linkPending).toMatch(/pending \? "opacity-100" : "opacity-0"/);
  });
});
