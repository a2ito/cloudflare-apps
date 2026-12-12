import { z } from "zod";

export type ActionState = { error?: string; success?: string };

export const initialActionState: ActionState = {};

/** 画面（ブラウザ）に返すアクションの結果。成功のメッセージと、保存した人物の id */
export type ActionDone = { message: string; personId?: number };

/** アクションの本文（画面が JSON で送る、名前と値の組） */
export type ActionBody = Record<string, unknown>;

/** 本文を Zod スキーマで検証し、失敗時は先頭のメッセージを返す */
export function parseForm<T extends z.ZodTypeAny>(
  schema: T,
  body: ActionBody,
): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  const result = schema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    return { ok: false, error: first ? first.message : "入力内容が不正です" };
  }
  return { ok: true, data: result.data };
}

/** 本文の値が送られているか（空文字・null・未指定は「無い」扱い） */
export const isPresent = (value: unknown): boolean =>
  value !== undefined && value !== null && value !== "";

export const idFromForm = z.coerce.number().int().positive();
