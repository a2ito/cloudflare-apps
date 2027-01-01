export const CATEGORY_NAME_MAX_LENGTH = 50;

export type CategoryNameValidation =
  | { ok: true; value: string }
  | { ok: false; error: "category-name-empty" | "category-name-too-long" };

/** カテゴリ名を前後の空白を除いたうえで検証する。全グループの選択肢に出るので長さを制限する */
export const normalizeCategoryName = (
  input: unknown,
): CategoryNameValidation => {
  const value = typeof input === "string" ? input.trim() : "";
  if (value.length === 0) return { ok: false, error: "category-name-empty" };
  if (value.length > CATEGORY_NAME_MAX_LENGTH) {
    return { ok: false, error: "category-name-too-long" };
  }
  return { ok: true, value };
};
