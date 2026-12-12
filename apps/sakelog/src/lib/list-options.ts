import type { DrinkSort } from "@/db/queries";

/** 一覧の並び順の選択肢。URL の sort の値と、画面の表示名 */
export const SORT_OPTIONS: readonly { value: DrinkSort; label: string }[] = [
  { value: "recent", label: "飲んだ日が新しい順" },
  { value: "rating", label: "総合評価が高い順" },
  { value: "price", label: "価格が高い順" },
];

/** クエリの値を前後の空白を除いて読む。空なら undefined */
export function trimmedParam(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** URL の sort を読む。知らない値は既定（飲んだ日が新しい順）に倒す */
export function parseSort(value: string | undefined): DrinkSort {
  return SORT_OPTIONS.find((s) => s.value === value)?.value ?? "recent";
}

/** URL の minRating を読む。1 以上の整数だけ通す */
export function parseMinRating(value: string | undefined): number | undefined {
  const minRating = Number(value ?? 0);
  return Number.isInteger(minRating) && minRating > 0 ? minRating : undefined;
}
