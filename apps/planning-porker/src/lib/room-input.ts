/**
 * ルームの操作が受け取る本文の検証。画面は JSON（@void/react の useForm / action() が送る形）で送る。
 * 誤りは先頭のメッセージだけを返し、アクションが 422 のテキストにする。
 */
import { MAX_NAME_LENGTH } from "./limits";

export type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

const asRecord = (body: unknown): Record<string, unknown> =>
  typeof body === "object" && body !== null
    ? (body as Record<string, unknown>)
    : {};

/**
 * 新しく書き込む名前だけに掛ける制限。取り消しと退出には掛けない
 * （制限を入れる前に入った人が抜けられなくなるため）。
 * 投票は、すでに居る人かどうかを見てから castVote が掛ける。
 */
export function newNameError(name: string): string | null {
  if (name.length > MAX_NAME_LENGTH)
    return `名前は ${MAX_NAME_LENGTH} 文字までです`;
  // 票は名前をキーにしたオブジェクトで画面へ渡す。このキーだけは普通の値として入らない
  if (name === "__proto__") return "この名前は使えません";
  return null;
}

/** 参加。名前の前後の空白は取る（同じ名前で入り直したときに同じ人として扱うため） */
export function parseJoin(body: unknown): Parsed<{ name: string }> {
  const name = asRecord(body).name;
  if (typeof name !== "string" || name.trim() === "")
    return { ok: false, error: "名前を入力してください" };
  const trimmed = name.trim();
  const error = newNameError(trimmed);
  return error ? { ok: false, error } : { ok: true, data: { name: trimmed } };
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
