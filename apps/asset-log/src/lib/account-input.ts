import { z } from "zod";
import {
  ACCOUNT_KINDS,
  type AccountKind,
  isInvestment,
  MAX_NAME_LENGTH,
} from "@/lib/account-fields";
import { parseYen } from "@/lib/money";

export type ParseResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

const firstError = (error: z.ZodError): string =>
  error.issues[0]?.message ?? "入力内容が正しくありません";

/**
 * 口座のフォームが送る形（全部文字列）。ページアクションの型付けにだけ使い、
 * 値の検証は parseAccountInput が行う（先頭のメッセージだけを画面に出すため）。
 */
export const accountFormShape = z.object({
  name: z.string(),
  kind: z.string(),
  /** 毎月の積立額。空は積立なし */
  monthlyContribution: z.string(),
  /** 引き落とし口座の ID。空は設定なし */
  debitAccountId: z.string(),
});

export type AccountFormValues = z.infer<typeof accountFormShape>;

const accountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "口座の名前を入力してください")
    .max(MAX_NAME_LENGTH, `口座の名前は ${MAX_NAME_LENGTH} 文字までです`),
  kind: z.enum(ACCOUNT_KINDS, { error: "種別が正しくありません" }),
  monthlyContribution: z.string(),
  debitAccountId: z
    .string()
    .trim()
    .refine((s) => s === "" || /^[1-9]\d{0,15}$/.test(s), {
      error: "引き落とし口座が正しくありません",
    }),
});

export type AccountInput = {
  name: string;
  kind: AccountKind;
  /** 投資の口座だけ。null は積立なし */
  monthlyContribution: number | null;
  /** 積立があるときだけ。null は設定なし */
  debitAccountId: number | null;
};

/**
 * 口座の入力を検証する。投資でない口座の積立と、積立の無い口座の引き落とし口座は捨てる
 * （種別を変えたときに、見えなくなった欄の値が残らないように）。
 * 引き落とし口座が自分の預金口座かどうかは DB を見ないと分からないので、アクションが確かめる。
 */
export function parseAccountInput(raw: unknown): ParseResult<AccountInput> {
  const result = accountSchema.safeParse(raw);
  if (!result.success) return { ok: false, error: firstError(result.error) };
  const { name, kind } = result.data;

  if (!isInvestment(kind))
    return {
      ok: true,
      data: { name, kind, monthlyContribution: null, debitAccountId: null },
    };

  const contribution = parseYen(result.data.monthlyContribution);
  if (!contribution.ok)
    return { ok: false, error: `積立額: ${contribution.error}` };
  if (contribution.value !== null && contribution.value <= 0)
    return { ok: false, error: "積立額は 1 円以上で入力してください" };
  const monthlyContribution = contribution.value;
  const debitAccountId =
    monthlyContribution !== null && result.data.debitAccountId !== ""
      ? Number(result.data.debitAccountId)
      : null;
  return {
    ok: true,
    data: { name, kind, monthlyContribution, debitAccountId },
  };
}
