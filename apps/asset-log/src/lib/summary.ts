import {
  ACCOUNT_KINDS,
  type AccountKind,
  isInvestment,
  isLiability,
} from "@/lib/account-fields";
import {
  groupByAccount,
  type LedgerAccount,
  type LedgerSnapshot,
  latestAtOrBefore,
} from "@/lib/ledger";
import { monthRange } from "@/lib/month";

export type HistoryPoint = {
  month: string;
  assets: number;
  /** 負債の残り（正の数） */
  liabilities: number;
  netWorth: number;
  /** 元本を記録している投資の口座の、評価額の合計と元本の合計（含み益 = 前者 - 後者） */
  investedValue: number;
  principal: number;
};

export type Allocation = { kind: AccountKind; amount: number; ratio: number };

export type Summary = {
  history: HistoryPoint[];
  latest:
    | (HistoryPoint & {
        /** 前の月からの純資産の増減。最初の月は null */
        change: number | null;
        /** 含み益。元本を記録した口座が無ければ null */
        gain: number | null;
        gainRate: number | null;
        /** 種別ごとの資産の配分（負債とマイナスの残高は含めない）。多い順 */
        allocation: Allocation[];
      })
    | null;
};

/**
 * 月ごとの純資産の推移と、いちばん新しい月の内訳を出す。
 *
 * 毎月すべての口座を入れるとは限らないので、記録の無い月はいちばん新しい前の記録を引き継ぐ
 * （年金のように年に 1 回しか見ない口座でも、推移がその月だけ落ちないように）。
 * 使わなくなった口座は、最後の記録の月までしか数えない（解約した口座が残り続けないように）。
 */
export function summarize(
  accounts: readonly LedgerAccount[],
  snapshots: readonly LedgerSnapshot[],
): Summary {
  if (snapshots.length === 0) return { history: [], latest: null };
  const grouped = groupByAccount(snapshots);
  const months = snapshots.map((s) => s.month).sort();
  const range = monthRange(months[0], months[months.length - 1]);

  const valuesAt = (month: string) =>
    accounts.flatMap((account) => {
      const list = grouped.get(account.id);
      const snapshot = latestAtOrBefore(list, month);
      if (!snapshot || !list) return [];
      if (account.archived && month > list[list.length - 1].month) return [];
      return [{ account, snapshot }];
    });

  const history = range.map((month): HistoryPoint => {
    const point = {
      month,
      assets: 0,
      liabilities: 0,
      netWorth: 0,
      investedValue: 0,
      principal: 0,
    };
    for (const { account, snapshot } of valuesAt(month)) {
      if (isLiability(account.kind)) point.liabilities += snapshot.amount;
      else point.assets += snapshot.amount;
      if (isInvestment(account.kind) && snapshot.principal !== null) {
        point.investedValue += snapshot.amount;
        point.principal += snapshot.principal;
      }
    }
    point.netWorth = point.assets - point.liabilities;
    return point;
  });

  const last = history[history.length - 1];
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const hasPrincipal = valuesAt(last.month).some(
    ({ account, snapshot }) =>
      isInvestment(account.kind) && snapshot.principal !== null,
  );
  const gain = hasPrincipal ? last.investedValue - last.principal : null;

  return {
    history,
    latest: {
      ...last,
      change: previous ? last.netWorth - previous.netWorth : null,
      gain,
      gainRate:
        gain !== null && last.principal > 0 ? gain / last.principal : null,
      allocation: allocationOf(valuesAt(last.month)),
    },
  };
}

function allocationOf(
  values: readonly { account: LedgerAccount; snapshot: LedgerSnapshot }[],
): Allocation[] {
  const byKind = new Map<AccountKind, number>();
  for (const { account, snapshot } of values) {
    if (isLiability(account.kind) || snapshot.amount <= 0) continue;
    byKind.set(account.kind, (byKind.get(account.kind) ?? 0) + snapshot.amount);
  }
  const total = [...byKind.values()].reduce((sum, v) => sum + v, 0);
  return ACCOUNT_KINDS.flatMap((kind) => {
    const amount = byKind.get(kind);
    return amount ? [{ kind, amount, ratio: amount / total }] : [];
  }).sort((a, b) => b.amount - a.amount);
}
