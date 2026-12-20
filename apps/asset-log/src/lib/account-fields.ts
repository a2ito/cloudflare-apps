/** 口座の種別。並びは入力欄の選択肢と配分の表示の順 */
export const ACCOUNT_KINDS = [
  "cash",
  "securities",
  "fund",
  "pension",
  "crypto",
  "real_estate",
  "other",
  "liability",
] as const;

export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const ACCOUNT_KIND_LABELS: Record<AccountKind, string> = {
  cash: "預金",
  securities: "証券",
  fund: "投資信託",
  pension: "年金・iDeCo",
  crypto: "暗号資産",
  real_estate: "不動産",
  other: "その他",
  liability: "ローン・負債",
};

export function isAccountKind(value: string): value is AccountKind {
  return (ACCOUNT_KINDS as readonly string[]).includes(value);
}

/** 負債。残っている額を正の数で持ち、純資産を出すときに引く */
export function isLiability(kind: AccountKind): boolean {
  return kind === "liability";
}

/** 投資の口座。元本（積み立てた総額）を持ち、毎月の積立を設定できる */
export function isInvestment(kind: AccountKind): boolean {
  return (
    kind === "securities" ||
    kind === "fund" ||
    kind === "pension" ||
    kind === "crypto"
  );
}

/** 積立の引き落とし口座にできる種別 */
export function canBeDebitAccount(kind: AccountKind): boolean {
  return kind === "cash";
}

export const MAX_NAME_LENGTH = 40;
