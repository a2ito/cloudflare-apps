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

/** 本文の id を読む。不正なら null */
export function parseId(raw: unknown): number | null {
  const id = idSchema.safeParse(
    typeof raw === "object" && raw !== null
      ? (raw as { id?: unknown }).id
      : undefined,
  );
  return id.success ? id.data : null;
}

/**
 * 数値の欄。z.coerce.number() だと空欄が 0 として通ってしまうため、空欄は先に弾く。
 * 範囲などの条件は refine で数値のスキーマに足す。
 */
export function numberField(
  label: string,
  refine: (n: z.ZodNumber) => z.ZodType<number, number> = (n) => n,
) {
  return z
    .string({ error: `${label}を入力してください` })
    .trim()
    .min(1, `${label}を入力してください`)
    .transform(Number)
    .pipe(refine(z.number({ error: `${label}は数値で入力してください` })));
}
