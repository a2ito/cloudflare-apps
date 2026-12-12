import type { defineHandler } from "void";
import { type AdminUser, getSessionUser } from "@/server/auth";
import "@/server/shared";

/** loader・ページアクションに渡る context */
export type HandlerContext = Parameters<Parameters<typeof defineHandler>[0]>[0];

/**
 * ログイン中の管理者を返す。未ログインなら null。
 *
 * ログインはグローバルミドルウェア（src/middleware/auth.ts）が確かめて context に載せている。
 * ただしグループを消す操作は、ミドルウェアの例外（ログイン無しで通すパス）に頼らず、
 * ここでもう一度セッションから確かめる（ミドルウェアが載せていないときだけ）（旧構成ではアクションごとに requireAdmin() していた）。
 */
export async function requireUser(
  c: HandlerContext,
): Promise<AdminUser | null> {
  const checked = c.get("sessionUser");
  // ミドルウェアが確かめた結果は、未ログイン（null）でも信じる。載せていない（undefined）ときだけ確かめ直す
  if (checked !== undefined) return checked;
  return getSessionUser(c.req.raw.headers);
}
