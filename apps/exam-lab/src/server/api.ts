import { type HandlerContext, requireUser } from "@/server/session";
import type { AppUser } from "@/server/auth";

/** 旧版の requireApiUser と同じ形のエラー本文 */
export const errorJson = (
  c: HandlerContext,
  error: string,
  status: 400 | 401 | 404 | 500,
) => c.json({ error }, status);

/**
 * API の入り口で呼ぶ。ログイン済みならユーザを、未ログインなら 401 のレスポンスを返す。
 * グローバルミドルウェアも見ているが、データを返す・書き換える入り口ごとにもう一度確かめる。
 */
export async function requireApiUser(
  c: HandlerContext,
): Promise<AppUser | Response> {
  const user = await requireUser(c);
  return user ?? errorJson(c, "Unauthorized", 401);
}

/** 本文を JSON のオブジェクトとして読む。壊れた JSON やオブジェクト以外は undefined */
export async function readJsonObject(
  c: HandlerContext,
): Promise<Record<string, unknown> | undefined> {
  const body: unknown = await c.req.json().catch(() => undefined);
  return typeof body === "object" && body !== null && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : undefined;
}

/** 空でない文字列だけを返す（それ以外は undefined） */
export const asName = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/** 0 でない有限の数だけを返す（旧版の `!value` による検査と同じ） */
export const asId = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value !== 0
    ? value
    : undefined;

/** クエリ文字列の数値。数でなければ undefined（旧版は Number() の結果をそのまま使っていた） */
export const queryNumber = (value: string | undefined): number | undefined => {
  const n = Number(value);
  return value !== undefined && Number.isFinite(n) ? n : undefined;
};
