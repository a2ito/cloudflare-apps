import { z } from "zod";
import { isDate } from "@/lib/date";
import { MAX_KCAL } from "@/lib/limits";

const mealSchema = z.object({
  eatenOn: z.string().refine(isDate, "日付の形式が不正です"),
  foodName: z
    .string()
    .trim()
    .min(1, "食品名を入力してください")
    .max(100, "食品名が長すぎます"),
  kcal: z.coerce
    .number({ error: "カロリーは数値で入力してください" })
    .int("カロリーは整数で入力してください")
    .min(0, "カロリーは 0 以上で入力してください")
    .max(MAX_KCAL, `カロリーは ${MAX_KCAL} 以下で入力してください`),
});

/**
 * 画面のフォームが送る形（全部文字列）。ページアクションの型付けにだけ使い、
 * 値の検証は parseMealInput が行う（先頭のメッセージだけを画面に出すため）。
 */
export const mealFormShape = z.object({
  eatenOn: z.string(),
  foodName: z.string(),
  kcal: z.string(),
});

export type MealInput = z.infer<typeof mealSchema>;

export type ParseResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

/** 記録の入力を検証し、失敗時は先頭のメッセージを返す */
export function parseMealInput(raw: unknown): ParseResult<MealInput> {
  const input = typeof raw === "object" && raw !== null ? raw : {};
  // 空欄は coerce で 0 になり「0 kcal」として通ってしまうため、先に弾く
  if (String((input as { kcal?: unknown }).kcal ?? "").trim() === "")
    return { ok: false, error: "カロリーを入力してください" };
  const result = mealSchema.safeParse(input);
  if (!result.success) {
    const first = result.error.issues[0];
    return { ok: false, error: first ? first.message : "入力内容が不正です" };
  }
  return { ok: true, data: result.data };
}

const idSchema = z.coerce.number().int().positive();

/** 削除する記録の ID。不正なら null */
export function parseMealId(raw: unknown): number | null {
  const id = idSchema.safeParse(
    typeof raw === "object" && raw !== null
      ? (raw as { id?: unknown }).id
      : undefined,
  );
  return id.success ? id.data : null;
}
