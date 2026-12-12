import { UserError } from "@/lib/user-error";
import type { HandlerContext } from "@/server/session";

/** 本文は JSON（@void/react の useForm / action() が送る形）。それ以外の形式は受け付けない */
export async function readJsonBody(c: HandlerContext): Promise<unknown> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return undefined;
  return c.req.json().catch(() => undefined);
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
