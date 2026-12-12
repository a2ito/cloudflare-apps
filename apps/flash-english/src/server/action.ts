import type { AppUser } from "@/server/auth";
import { type HandlerContext, requireUser } from "@/server/session";

/**
 * データを書き換えるページアクションの共通の前処理。
 * ログインはミドルウェアも見ているが、書き換える操作なので、ここでももう一度確かめる。
 * 未ログインはリダイレクトせず 401 で断る（画面の fetch が受け取る）。
 */
export async function withUser(
  c: HandlerContext,
  run: (user: AppUser) => Promise<Response | void>,
): Promise<Response | void> {
  const user = await requireUser(c);
  if (!user) return c.text("Unauthorized", 401);
  return run(user);
}

/** 本文は JSON（@void/react の useForm / action() が送る形）。それ以外の形式は受け付けない */
export async function readJsonBody(c: HandlerContext): Promise<unknown> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return undefined;
  return c.req.json().catch(() => undefined);
}
