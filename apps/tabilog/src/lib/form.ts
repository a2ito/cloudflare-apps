import { z } from "zod";

/** 入力を Zod スキーマで検証し、失敗時は画面にそのまま出す先頭のメッセージを返す */
export function parseInput<T extends z.ZodTypeAny>(
  schema: T,
  raw: unknown,
): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    return {
      ok: false,
      error: first
        ? `${first.path.join(".")}: ${first.message}`
        : "入力内容が不正です",
    };
  }
  return { ok: true, data: result.data };
}

/** 空文字を undefined に寄せた任意テキスト */
export function optionalText(max = 2000) {
  return z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().trim().max(max).optional(),
  );
}

export const idFromForm = z.coerce.number().int().positive();
/** 空文字・未指定は undefined（新規作成のときの id など） */
export const optionalIdFromForm = z.preprocess(
  (v) => (v === "" || v === undefined || v === null ? undefined : v),
  z.coerce.number().int().positive().optional(),
);

/** URL や本文の ID。不正なら null */
export function parseId(raw: unknown): number | null {
  const id = idFromForm.safeParse(raw);
  return id.success ? id.data : null;
}
