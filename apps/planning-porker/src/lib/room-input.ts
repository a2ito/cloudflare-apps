/**
 * ルームの操作が受け取る本文の検証。画面は JSON（@void/react の useForm / action() が送る形）で送る。
 * 誤りは先頭のメッセージだけを返し、アクションが 422 のテキストにする。
 */

export type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

const asRecord = (body: unknown): Record<string, unknown> =>
  typeof body === "object" && body !== null
    ? (body as Record<string, unknown>)
    : {};

/** 参加。名前の前後の空白は取る（同じ名前で入り直したときに同じ人として扱うため） */
export function parseJoin(body: unknown): Parsed<{ name: string }> {
  const name = asRecord(body).name;
  if (typeof name !== "string" || name.trim() === "")
    return { ok: false, error: "名前を入力してください" };
  return { ok: true, data: { name: name.trim() } };
}

/** 投票の取り消しと退出。名前はブラウザが覚えているものをそのまま使うので、空白は取らない */
export function parseName(body: unknown): Parsed<{ name: string }> {
  const name = asRecord(body).name;
  if (typeof name !== "string" || name === "")
    return { ok: false, error: "名前がありません" };
  return { ok: true, data: { name } };
}

/** 投票。値は整数列（D1 の integer）に入るので、整数だけを受ける */
export function parseVote(
  body: unknown,
): Parsed<{ name: string; value: number }> {
  const name = parseName(body);
  if (!name.ok) return name;
  const value = asRecord(body).value;
  if (typeof value !== "number" || !Number.isInteger(value))
    return { ok: false, error: "見積もりの値が正しくありません" };
  return { ok: true, data: { name: name.data.name, value } };
}
