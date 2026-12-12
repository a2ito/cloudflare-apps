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
  const checked = c.get("sessionUser");
  // ミドルウェアが確かめた結果は、未ログイン（null）でも信じる。載せていない（undefined）ときだけ確かめ直す
  if (checked !== undefined) return checked;
  return getSessionUser(c.req.raw.headers);
}
