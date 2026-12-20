import { z } from "zod";
import { type AccountKind, isInvestment } from "@/lib/account-fields";
import type { ParseResult } from "@/lib/account-input";
import { parseYen } from "@/lib/money";

/** 月の残高の入力画面が送る形。金額は入力欄の文字列のまま送り、ここで読む */
export const monthFormShape = z.object({
  entries: z.array(
    z.object({
      accountId: z.number().int().positive(),
      amount: z.string(),
      principal: z.string(),
    }),
  ),
});

export type MonthEntry = {
  accountId: number;
  /** null はこの月の記録を持たない（消す） */
  amount: number | null;
  /** 投資の口座だけ。null は元本を記録しない */
  principal: number | null;
};

type OwnedAccount = { id: number; name: string; kind: AccountKind };

/**
 * 月の入力を検証する。口座は持ち主のものだけ受け付ける（他人の口座の ID を混ぜられても書かない）。
 * 誤りは口座の名前を添えて返す（どの欄を直せばよいか分かるように）。
 */
export function parseMonthEntries(
  raw: z.infer<typeof monthFormShape>,
  owned: readonly OwnedAccount[],
): ParseResult<MonthEntry[]> {
  const byId = new Map(owned.map((a) => [a.id, a]));
  const seen = new Set<number>();
  const entries: MonthEntry[] = [];
  for (const entry of raw.entries) {
    const account = byId.get(entry.accountId);
    if (!account || seen.has(entry.accountId))
      return { ok: false, error: "口座が見つかりません" };
    seen.add(entry.accountId);

    const amount = parseYen(entry.amount);
    if (!amount.ok)
      return { ok: false, error: `${account.name}: ${amount.error}` };
    if (amount.value === null) {
      entries.push({ accountId: account.id, amount: null, principal: null });
      continue;
    }

    let principal: number | null = null;
    if (isInvestment(account.kind)) {
      const parsed = parseYen(entry.principal);
      if (!parsed.ok)
        return { ok: false, error: `${account.name}（元本）: ${parsed.error}` };
      principal = parsed.value;
    }
    entries.push({ accountId: account.id, amount: amount.value, principal });
  }
  return { ok: true, data: entries };
}
