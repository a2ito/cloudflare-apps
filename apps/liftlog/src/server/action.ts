import { defineHandler } from "void";
import type { AppUser } from "@/server/auth";
import { parseId } from "@/lib/form";
import { type HandlerContext, requireUser } from "@/server/session";

/**
 * 記録を書き換えるページアクションの共通の前処理。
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
async function readJsonBody(c: HandlerContext): Promise<unknown> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return undefined;
  return c.req.json().catch(() => undefined);
}

/**
 * `{ id }` だけを受け取る削除系のアクション。
 * ID は検証して渡す。持ち主の違う ID でも run が user_id で絞るので、他人の記録は消えない。
 */
export function defineIdAction(
  run: (user: AppUser, id: number) => Promise<unknown>,
) {
  return defineHandler((c) =>
    withUser(c, async (user) => {
      const body = await readJsonBody(c);
      if (body === undefined)
        return c.text("本文は JSON で送ってください", 415);

      const id = parseId(body);
      if (id === null) return c.text("ID が不正です", 400);

      await run(user, id);
    }),
  );
}
