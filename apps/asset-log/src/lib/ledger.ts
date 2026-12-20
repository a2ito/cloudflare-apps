import type { AccountKind } from "@/lib/account-fields";

/** 計算に使う口座の形（DB の行から必要なものだけ） */
export type LedgerAccount = {
  id: number;
  kind: AccountKind;
  archived: boolean;
  monthlyContribution: number | null;
  debitAccountId: number | null;
};

/** 計算に使う残高の形 */
export type LedgerSnapshot = {
  accountId: number;
  month: string;
  amount: number;
  principal: number | null;
};

/** 口座ごとに、月の古い順に並べた残高 */
export function groupByAccount(
  snapshots: readonly LedgerSnapshot[],
): Map<number, LedgerSnapshot[]> {
  const grouped = new Map<number, LedgerSnapshot[]>();
  for (const s of [...snapshots].sort((a, b) =>
    a.month.localeCompare(b.month),
  )) {
    const list = grouped.get(s.accountId) ?? [];
    list.push(s);
    grouped.set(s.accountId, list);
  }
  return grouped;
}

/** month 以前（month を含む）でいちばん新しい残高 */
export function latestAtOrBefore(
  list: readonly LedgerSnapshot[] | undefined,
  month: string,
): LedgerSnapshot | undefined {
  if (!list) return undefined;
  for (let i = list.length - 1; i >= 0; i--)
    if (list[i].month <= month) return list[i];
  return undefined;
}
