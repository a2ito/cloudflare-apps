import type { ActionResult } from "@/lib/action-result";

/** 書き込みの結果が入力の誤り（ok: false）であることを確かめて、その文言を返す */
export function errorOf(result: ActionResult): string {
  if (result.ok) throw new Error("エラーを返すはずが、成功しました");
  return result.error;
}

/** リダイレクトで終わる書き込みを実行し、移り先を返す */
export async function expectRedirect(
  run: () => Promise<ActionResult>,
): Promise<string> {
  const result = await run();
  if (!result.ok) throw new Error(`失敗しました: ${result.error}`);
  if (result.redirect === undefined)
    throw new Error("リダイレクトが返りませんでした");
  return result.redirect;
}
