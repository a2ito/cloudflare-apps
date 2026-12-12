import type { DrizzleD1Database } from "drizzle-orm/d1";
import { defineHandler } from "void";
import { getDb } from "@/db";
import { getUserGroupId } from "@/lib/getUserGroupId";
import { getSessionUser } from "@/server/auth";
import "@/server/shared";

/** ルートのハンドラに渡る context */
export type HandlerContext = Parameters<Parameters<typeof defineHandler>[0]>[0];

export type AuthorizedContext = {
  ok: true;
  db: DrizzleD1Database;
  userId: string;
  groupId: string;
};

export type AuthorizationFailure = {
  ok: false;
  response: Response;
};

export type AuthorizationResult = AuthorizedContext | AuthorizationFailure;

/**
 * ログイン中のユーザの id を返す。未ログインなら null。
 *
 * ログインはグローバルミドルウェア（src/middleware/auth.ts）が確かめて context に載せている。
 * ただし記録を書き換える API は、ミドルウェアの例外（unguarded なパス）に頼らず、
 * ここでもう一度確かめる（ミドルウェアが載せていないときだけ）。
 */
export async function requireUserId(c: HandlerContext): Promise<string | null> {
  const checked = c.get("sessionUserId");
  // ミドルウェアが確かめた結果は、未ログイン（null）でも信じる。載せていない（undefined）ときだけ確かめ直す
  if (checked !== undefined) return checked;
  return getSessionUser(c.req.raw.headers);
}

/**
 * セッションからユーザを特定し、所属グループまで解決する。
 * 失敗時は呼び出し側がそのまま返せる Response（401 / 403）を返す。
 * 認証なしの API を足さない（以前、集計 API が認証なしで全グループの合計を返していた）。
 */
export async function authorize(
  c: HandlerContext,
): Promise<AuthorizationResult> {
  const userId = await requireUserId(c);
  if (!userId) {
    return {
      ok: false,
      response: Response.json({ error: "unauthorized" }, { status: 401 }),
    };
  }
  const db = await getDb();

  try {
    const groupId = await getUserGroupId(db, userId);
    return { ok: true, db, userId, groupId };
  } catch (err) {
    if (err instanceof Error && err.message === "USER_HAS_NO_GROUP") {
      return {
        ok: false,
        response: Response.json({ error: "no-group" }, { status: 403 }),
      };
    }
    throw err;
  }
}

/**
 * ルートのパスパラメータ（[id]）を数値で受ける。整数で 1 以上のときだけ返す。
 * Next.js の時代は params を Promise で受けていた。
 */
export function paramId(c: HandlerContext, name = "id"): number | null {
  const id = Number(c.req.param(name));
  return Number.isInteger(id) && id > 0 ? id : null;
}
