import { isInvestment } from "@/lib/account-fields";
import {
  groupByAccount,
  type LedgerAccount,
  type LedgerSnapshot,
  latestAtOrBefore,
} from "@/lib/ledger";
import { monthsBetween, shiftMonth } from "@/lib/month";

export type PrefillRow = {
  accountId: number;
  /** 入力欄の初期値。null は空欄（前の記録が無い） */
  amount: number | null;
  principal: number | null;
  /** この月の記録がもうあるか（あればその値をそのまま出し、積立は足さない） */
  saved: boolean;
  /** 前の記録から、積立で動かした額（評価額）。引き落とし口座は負になる */
  adjustment: number;
  /** 前の記録から、積立で動かした額（元本） */
  principalAdjustment: number;
};

/**
 * 月の入力画面の初期値を決める。
 *
 * この月の記録がある口座はその値を出す。無い口座は、いちばん新しい前の記録を引き継ぎ、
 * その月から経った月数ぶんの積立を足す（評価額と元本の両方）。引き落とし口座からは同じ額を引く
 * （銀行から投信へお金が移っただけで、純資産が増えたように見えないように）。
 *
 * 積立を記録として毎月書き込む（Cron）のではなく、画面を開いたときにここで計算する。
 * 書き込みのタイミングと入力が食い違う心配がなく、積立額を変えても過去の記録は動かない。
 *
 * 出す口座は、使っている口座と、この月の記録がある使わなくなった口座（直せるように）。
 */
export function prefillMonth(
  month: string,
  accounts: readonly LedgerAccount[],
  snapshots: readonly LedgerSnapshot[],
): PrefillRow[] {
  const grouped = groupByAccount(snapshots);
  const previousMonth = shiftMonth(month, -1);

  const contributionOf = (a: LedgerAccount): number =>
    !a.archived && isInvestment(a.kind) && a.monthlyContribution
      ? a.monthlyContribution
      : 0;

  return accounts.flatMap((account): PrefillRow[] => {
    const list = grouped.get(account.id);
    const current = list?.find((s) => s.month === month);
    if (current)
      return [
        {
          accountId: account.id,
          amount: current.amount,
          principal: current.principal,
          saved: true,
          adjustment: 0,
          principalAdjustment: 0,
        },
      ];
    if (account.archived) return [];

    const last = latestAtOrBefore(list, previousMonth);
    if (!last)
      return [
        {
          accountId: account.id,
          amount: null,
          principal: null,
          saved: false,
          adjustment: 0,
          principalAdjustment: 0,
        },
      ];

    // 経過月数はこの口座自身の前の記録から数える。引き落とし口座も同じで、積立元の記録がいつかは見ない。
    // 銀行の実際の残高からは、積立元を入れなかった月や、積立元にまだ記録が無いときも毎月引かれているため
    const elapsed = monthsBetween(last.month, month);
    const added = contributionOf(account) * elapsed;
    const debited =
      accounts
        .filter((a) => a.debitAccountId === account.id && a.id !== account.id)
        .reduce((sum, a) => sum + contributionOf(a), 0) * elapsed;
    const adjustment = added - debited;
    const principalAdjustment =
      isInvestment(account.kind) && last.principal !== null ? added : 0;

    return [
      {
        accountId: account.id,
        amount: last.amount + adjustment,
        principal:
          last.principal === null ? null : last.principal + principalAdjustment,
        saved: false,
        adjustment,
        principalAdjustment,
      },
    ];
  });
}
