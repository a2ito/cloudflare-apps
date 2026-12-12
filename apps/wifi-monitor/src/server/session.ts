import type { defineHandler } from "void";
import { type AppUser, getSessionUser } from "@/server/auth";
import "@/server/shared";

/** loader・ページアクションに渡る context */
export type HandlerContext = Parameters<Parameters<typeof defineHandler>[0]>[0];

/**
 * ログイン中のユーザを返す。未ログインなら null。
 *
 * ログインはグローバルミドルウェア（src/middleware/auth.ts）が確かめて context に載せている。
 * ただし記録を書き換える操作は、ミドルウェアの例外（unguarded なパス）に頼らず、
 * ここでもう一度セッションから確かめる（旧構成ではアクションごとに requireUser() していた）。
 */
export async function requireUser(c: HandlerContext): Promise<AppUser | null> {
  const checked = c.get("sessionUser");
  // ミドルウェアが確かめた結果は、未ログイン（null）でも信じる。載せていない（undefined）ときだけ確かめ直す
  if (checked !== undefined) return checked;
  return getSessionUser(c.req.raw.headers);
}

/** 本文は JSON（@void/react の useForm / action() が送る形）。それ以外の形式・壊れた JSON は undefined */
export async function readJsonBody(c: HandlerContext): Promise<unknown> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return undefined;
  return c.req.json().catch(() => undefined);
}
