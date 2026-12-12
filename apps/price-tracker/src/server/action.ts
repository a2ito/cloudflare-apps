import { defineHandler } from "void";
import type { Href } from "void/routes";
import type { ActionResult } from "@/lib/action-result";
import { type HandlerContext, requireUser } from "@/server/session";

/**
 * リクエストの本文を FormData にして返す。形式が読めなければ null。
 *
 * 画面（src/lib/use-action.ts）は、写真を含むフォームを multipart で、含まないものを JSON で送る
 * （@void/react の action() が File の有無で切り替える）。どちらも旧版のサーバーアクションと同じ
 * FormData として検証できるよう、ここで 1 つの形に揃える。
 */
export async function readFormData(
  c: HandlerContext,
): Promise<FormData | null> {
  const type = c.req.header("content-type") ?? "";

  if (type.startsWith("application/json")) {
    const body: unknown = await c.req.json().catch(() => undefined);
    if (typeof body !== "object" || body === null || Array.isArray(body))
      return null;
    const formData = new FormData();
    for (const [key, value] of Object.entries(body)) {
      if (value === null || value === undefined) continue;
      formData.append(key, String(value));
    }
    return formData;
  }

  if (
    type.startsWith("multipart/form-data") ||
    type.startsWith("application/x-www-form-urlencoded")
  ) {
    return c.req.raw.formData().catch(() => null);
  }
  return null;
}

/**
 * 商品・荷姿・価格記録・カテゴリを書き換えるページアクションの共通の枠。
 * - ログインはミドルウェアも見ているが、書き換える操作なので、ここでももう一度確かめる。
 *   未ログインはリダイレクトせず 401 で断る（画面の fetch が受け取る）
 * - 入力の誤りは 422 のテキストで返し、画面（エラーの表示）がそのまま出す
 * - 成功したら、redirect があればそこへ移り、なければ何も返さず Void に loader を読み直させる
 */
export function defineFormAction(
  run: (formData: FormData) => Promise<ActionResult>,
) {
  return defineHandler(async (c) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const formData = await readFormData(c);
    if (formData === null) return c.text("本文の形式が正しくありません", 415);

    const result = await run(formData);
    if (!result.ok) return c.text(result.error, 422);
    // 移り先はアクションが決める画面（商品ページや一覧）で、型では確かめられない
    if (result.redirect !== undefined)
      return c.redirect(result.redirect as Href);
  });
}
