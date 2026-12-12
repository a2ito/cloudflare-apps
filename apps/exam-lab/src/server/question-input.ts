export type ChoiceInput = { text: string; isCorrect: boolean };

/**
 * 選択肢の配列を確かめる。配列でない、または要素の形が違えば undefined。
 * 旧版は型を確かめずに使っていたので、text が文字列でない選択肢は D1 の書き込みで落ちていた。
 */
export function parseChoices(value: unknown): ChoiceInput[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const parsed: ChoiceInput[] = [];
  for (const item of value as unknown[]) {
    if (typeof item !== "object" || item === null) return undefined;
    const { text, isCorrect } = item as Record<string, unknown>;
    if (typeof text !== "string") return undefined;
    parsed.push({ text, isCorrect: Boolean(isCorrect) });
  }
  return parsed;
}
