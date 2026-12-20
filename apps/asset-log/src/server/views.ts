import type { Account, Snapshot } from "@/db/schema";
import {
  ACCOUNT_KIND_LABELS,
  type AccountKind,
  canBeDebitAccount,
  isAccountKind,
  isInvestment,
  isLiability,
} from "@/lib/account-fields";
import type { AccountFormValues } from "@/lib/account-input";
import type { LedgerAccount, LedgerSnapshot } from "@/lib/ledger";
import { formatYenInput } from "@/lib/money";

/*
 * loader が返す形。行をそのまま返すと user_id が SSR の埋め込み JSON と
 * JSON 取得でブラウザに渡るので、画面に要るものだけを詰め替える。
 */

// DB の値は検証してから書いているが、型を狭めるために読み直す
export const kindOf = (value: string): AccountKind =>
  isAccountKind(value) ? value : "other";

/** 計算（src/lib/prefill.ts・summary.ts）に渡す形 */
export const toLedgerAccount = (a: Account): LedgerAccount => ({
  id: a.id,
  kind: kindOf(a.kind),
  archived: a.archived,
  monthlyContribution: a.monthlyContribution,
  debitAccountId: a.debitAccountId,
});

export const toLedgerSnapshot = (s: Snapshot): LedgerSnapshot => ({
  accountId: s.accountId,
  month: s.month,
  amount: s.amount,
  principal: s.principal,
});

export function toAccountView(account: Account) {
  const kind = kindOf(account.kind);
  return {
    id: account.id,
    name: account.name,
    kind,
    kindLabel: ACCOUNT_KIND_LABELS[kind],
    liability: isLiability(kind),
    investment: isInvestment(kind),
    archived: account.archived,
    monthlyContribution: account.monthlyContribution,
  };
}

export type AccountView = ReturnType<typeof toAccountView>;

/** 編集フォームの初期値（フォームは全部文字列で持つ） */
export function toFormValues(account: Account): AccountFormValues {
  return {
    name: account.name,
    kind: kindOf(account.kind),
    monthlyContribution: formatYenInput(account.monthlyContribution),
    debitAccountId:
      account.debitAccountId === null ? "" : String(account.debitAccountId),
  };
}

/** 引き落とし口座の候補。使っている預金口座だけ（自分自身は除く） */
export function debitCandidates(
  all: readonly Account[],
  exceptId: number | null = null,
): { id: number; name: string }[] {
  return all
    .filter(
      (a) =>
        a.id !== exceptId && !a.archived && canBeDebitAccount(kindOf(a.kind)),
    )
    .map((a) => ({ id: a.id, name: a.name }));
}
