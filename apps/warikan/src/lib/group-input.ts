import { z } from "zod";
import { isCurrencyCode } from "./currency";
import { MAX_GROUP_CURRENCIES } from "./group-currencies";
import { MAX_GROUP_MEMBERS } from "./limits";
import { DEFAULT_WEIGHT, parseWeight } from "./weight";
import { UserError } from "./user-error";

/**
 * 画面から送られる本文（JSON）の検証。ページアクションが使う。
 * 誤りは先頭のメッセージだけを UserError にして、画面がそのまま出す。
 */

const currencySchema = z
  .string()
  .refine(isCurrencyCode, "対応していない通貨です");

const memberNameSchema = z
  .string()
  .trim()
  .min(1, "名前を入力してください")
  .max(50);

const createGroupSchema = z.object({
  name: z.string().trim().min(1, "グループ名を入力してください").max(100),
  currency: currencySchema,
  // 精算通貨のほかに使う外貨
  currencies: z
    .array(currencySchema)
    .max(MAX_GROUP_CURRENCIES, `外貨は ${MAX_GROUP_CURRENCIES} つまでです`),
});

const memberIdSchema = z.object({
  memberId: z.string().min(1, "メンバーが指定されていません"),
});

const expenseIdSchema = z.object({
  expenseId: z.string().min(1, "立替が指定されていません"),
});

const expenseSchema = z.object({
  payerId: z.string().min(1, "支払った人を選択してください"),
  amount: z.string().min(1, "金額を入力してください"),
  currency: currencySchema,
  description: z.string().trim().max(100).optional().default(""),
  participantIds: z
    .array(z.string())
    .min(1, "割り勘対象を1人以上選択してください")
    .max(MAX_GROUP_MEMBERS, "割り勘対象が多すぎます"),
  // 傾斜をつけるか。外れていれば weights は使わず全員 1 倍（均等割り）にする
  weighted: z.boolean().optional().default(false),
  // メンバー ID ごとの倍率の入力（傾斜をつけるときだけ）
  weights: z.record(z.string(), z.string()).optional().default({}),
});

const rateSchema = z.object({
  currency: currencySchema,
  rate: z.string().min(1, "レートを入力してください"),
});

/** zod の誤りから、画面に出す先頭のメッセージを取る。型が違うなどの機械的な誤りは汎用の文言にする */
function firstMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue && issue.code !== "invalid_type"
    ? issue.message
    : "入力が不正です";
}

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new UserError(firstMessage(parsed.error));
  return parsed.data;
}

export const parseCreateGroup = (body: unknown) =>
  parse(createGroupSchema, body);

export const parseMemberName = (body: unknown) =>
  parse(z.object({ name: memberNameSchema }), body);

export const parseRenameMember = (body: unknown) =>
  parse(memberIdSchema.extend({ name: memberNameSchema }), body);

export const parseMemberId = (body: unknown) => parse(memberIdSchema, body);

export const parseExpenseId = (body: unknown) => parse(expenseIdSchema, body);

export const parseCurrency = (body: unknown) =>
  parse(z.object({ currency: currencySchema }), body);

export const parseRateUpdate = (body: unknown) => parse(rateSchema, body);

export type ExpenseInput = {
  payerId: string;
  amount: string;
  currency: string;
  description: string;
  participants: { memberId: string; weight: number }[];
};

/**
 * 立替の入力。割り勘対象ごとの重みは、「傾斜をつける」が外れていれば全員 1 倍にする。
 * 傾斜の入力欄が残っていても、外れていれば使わない。
 */
export function parseExpense(body: unknown): ExpenseInput {
  const data = parse(expenseSchema, body);
  // 同じ人が重なっていると主キーの重複で保存に失敗するので、1 人にまとめる
  const participants = [...new Set(data.participantIds)].map((memberId) => {
    if (!data.weighted) return { memberId, weight: DEFAULT_WEIGHT };
    // `data.weights[memberId]` だと、継承している名前（constructor など）で関数を拾う
    const input = Object.hasOwn(data.weights, memberId)
      ? data.weights[memberId]
      : "";
    const weight = parseWeight(input);
    if (weight === null) {
      throw new UserError(
        "傾斜は 0.5 から 10 までの 0.5 刻みで入力してください",
      );
    }
    return { memberId, weight };
  });
  return {
    payerId: data.payerId,
    amount: data.amount,
    currency: data.currency,
    description: data.description,
    participants,
  };
}
