import { z } from "zod";

export type ParseResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

/** 本文を Zod スキーマで検証し、失敗時は先頭のメッセージを返す（画面はそれをそのまま出す） */
export function parseInput<T extends z.ZodType>(
  schema: T,
  raw: unknown,
): ParseResult<z.infer<T>> {
  const result = schema.safeParse(
    typeof raw === "object" && raw !== null ? raw : {},
  );
  if (!result.success) {
    const first = result.error.issues[0];
    return { ok: false, error: first ? first.message : "入力内容が不正です" };
  }
  return { ok: true, data: result.data };
}

export const idSchema = z.coerce.number().int().positive();

/** URL のパラメータ（/decks/[id] や ?deck=）や本文の id を ID として読む。不正なら undefined */
export function parseId(value: unknown): number | undefined {
  // 空文字や配列は coerce で数に化けるので、文字列か数だけを通す
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const parsed = idSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}
