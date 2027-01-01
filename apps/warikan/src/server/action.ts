import { MAX_BODY_BYTES } from "@/lib/limits";
import { UserError } from "@/lib/user-error";
import { parseJson, readTextWithin } from "@/server/body";
import type { HandlerContext } from "@/server/session";

/** 本文は JSON（@void/react の useForm / action() が送る形）。それ以外の形式は受け付けない */
export async function readJsonBody(c: HandlerContext): Promise<unknown> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return undefined;
  // ログイン無しで送れるので、大きすぎる本文は解析する前に断る
  const text = await readTextWithin(c.req.raw, MAX_BODY_BYTES);
  if (text === null) throw new UserError("送信された内容が大きすぎます");
  return parseJson(text);
}

/**
 * ページアクションの共通の後始末。UserError（入力の誤り・対象が無い）は、
 * メッセージだけを 4xx のテキストで返す。画面はこれをそのまま出す。
 * それ以外のエラーは握りつぶさず、そのまま投げる（Void が 500 にする）。
 */
export async function respondUserError(
  c: HandlerContext,
  run: () => Promise<Response | void>,
): Promise<Response | void> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof UserError) return c.text(error.message, error.status);
    throw error;
  }
}
