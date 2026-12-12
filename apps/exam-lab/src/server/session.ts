import type { defineHandler } from "void";
import { type AppUser, getSessionUser } from "@/server/auth";
import "@/server/context";

/** loader・API ルートに渡る context */
export type HandlerContext = Parameters<Parameters<typeof defineHandler>[0]>[0];

/**
 * ログイン中のユーザを返す。未ログインなら null。
 *
 * ログインはグローバルミドルウェア（src/middleware/auth.ts）が確かめて context に載せている。
 * ただしデータを返す・書き換える API は、ミドルウェアの例外（unguarded なパス）に頼らず、
 * ここでもう一度セッションから確かめる（旧構成では API の入り口ごとに requireApiUser() していた）。
 */
export async function requireUser(c: HandlerContext): Promise<AppUser | null> {
  return c.get("sessionUser") ?? (await getSessionUser(c.req.raw.headers));
}
