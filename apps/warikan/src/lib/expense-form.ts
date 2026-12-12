/**
 * 立替フォームの入力を、ページアクション（addExpense / updateExpense）が受ける JSON にする。
 * 傾斜の入力欄は、フォームに残っていても「傾斜をつける」が外れていれば送らない
 * （サーバも weighted が false なら weights を使わない）。
 */
export function expenseBodyFromForm(formData: FormData): {
  payerId: string;
  amount: string;
  currency: string;
  description: string;
  participantIds: string[];
  weighted: boolean;
  weights: Record<string, string>;
} {
  const participantIds = formData.getAll("participantIds").map(String);
  const weighted = formData.get("weighted") === "on";
  const weights: Record<string, string> = {};
  if (weighted) {
    for (const id of participantIds)
      weights[id] = String(formData.get(`weight:${id}`) ?? "");
  }
  return {
    payerId: String(formData.get("payerId") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    currency: String(formData.get("currency") ?? ""),
    description: String(formData.get("description") ?? ""),
    participantIds,
    weighted,
    weights,
  };
}
