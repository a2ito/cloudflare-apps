import { defineHandler } from "void";
import type { ActionOutcome } from "@/lib/form";
import { asHref } from "@/lib/href";
import { type HandlerContext, requireUser } from "@/server/session";

/**
 * アクションの本文を FormData にして返す。読めなければ null。
 *
 * 画面（@void/react の action()）は、ファイル（画像）を含むときだけ multipart/form-data、
 * それ以外は JSON で送る。旧版は FormData を前提に検証していたので、JSON も FormData に直して同じ検証に通す。
 * JSON の値は文字列と数値と真偽値だけを受け取る（それ以外のキーは捨てる）。
 */
export async function readForm(c: HandlerContext): Promise<FormData | null> {
  const type = c.req.header("content-type") ?? "";
  try {
    if (type.startsWith("multipart/form-data")) return await c.req.formData();
    if (type.startsWith("application/json")) {
      const body: unknown = await c.req.json();
      if (typeof body !== "object" || body === null || Array.isArray(body))
        return null;
      const form = new FormData();
      for (const [key, value] of Object.entries(body)) {
        if (
          typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean"
        )
          form.append(key, String(value));
      }
      return form;
    }
  } catch {
    // 本文が壊れているときは、読めなかったものとして扱う
    return null;
  }
  return null;
}

/**
 * ページアクション 1 つ分のハンドラを作る。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 * 入力の誤りは 422 + 文言のテキストで返す（画面の ActionForm がそのまま出す）。
 * 成功したら何も返さず、Void が loader を読み直して画面を更新する。画面を移すときだけ redirect する。
 */
export function pageAction(run: (form: FormData) => Promise<ActionOutcome>) {
  return defineHandler(async (c) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const form = await readForm(c);
    if (form === null)
      return c.text("本文は JSON か multipart/form-data で送ってください", 415);

    const outcome = await run(form);
    if ("error" in outcome) return c.text(outcome.error, 422);
    if ("redirect" in outcome) return c.redirect(asHref(outcome.redirect));
  });
}
