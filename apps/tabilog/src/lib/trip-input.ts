import { z } from "zod";
import type { TripInput } from "@/db/queries";
import { optionalText, parseInput } from "@/lib/form";
import {
  DEFAULT_CURRENCY,
  MAX_TRIP_CURRENCIES,
  normalizeCurrency,
} from "@/lib/money";
import { MAX_TRIP_AREAS } from "@/lib/trip-areas";

/**
 * 画面のフォームが送る形。ページアクションの型付けにだけ使い、値の検証は parseTripInput が行う
 * （先頭のメッセージだけを画面に出すため）。通貨とエリアは行が増減するので配列で送る。
 */
export const tripFormShape = z.object({
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  note: z.string(),
  currencies: z.array(z.object({ code: z.string(), rate: z.string() })),
  areas: z.array(z.string()),
});

const optionalDate = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "日付の形式が不正です")
    .optional(),
);

const tripSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "旅行名を入力してください")
      .max(100, "旅行名が長すぎます"),
    startDate: optionalDate,
    endDate: optionalDate,
    note: optionalText(1000),
  })
  .refine((v) => !v.startDate || !v.endDate || v.startDate <= v.endDate, {
    message: "終了日は開始日以降にしてください",
    path: ["endDate"],
  });

/** 通貨は行が増減するので、1 行 = (code, rate) の組で受ける */
const currencyRowSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "通貨コードは 3 文字で入力してください"),
  rateToJpy: z.coerce
    .number()
    .positive("換算レートは 0 より大きい数を入力してください")
    .max(100000),
});

type ParseResult<T> = { ok: true; data: T } | { ok: false; error: string };

function parseCurrencyRows(raw: unknown): ParseResult<TripInput["currencies"]> {
  const rows: TripInput["currencies"] = [];
  const seen = new Set<string>();

  for (const row of Array.isArray(raw) ? raw : []) {
    const { code: rawCode, rate } = (row ?? {}) as Record<string, unknown>;
    // コードが空の行は「まだ選んでいない行」なので無視する
    if (typeof rawCode !== "string" || rawCode.trim() === "") continue;
    const parsed = currencyRowSchema.safeParse({
      code: rawCode,
      rateToJpy: rate ?? "",
    });
    if (!parsed.success)
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "通貨の指定が不正です",
      };

    const code = normalizeCurrency(parsed.data.code);
    // 円は主通貨として常に使えるので保存しない
    if (code === DEFAULT_CURRENCY) continue;
    if (seen.has(code))
      return { ok: false, error: `通貨 ${code} が重複しています` };
    seen.add(code);
    rows.push({ code, rateToJpy: parsed.data.rateToJpy });
  }

  if (rows.length > MAX_TRIP_CURRENCIES) {
    return {
      ok: false,
      error: `通貨は ${MAX_TRIP_CURRENCIES} 個まで登録できます`,
    };
  }
  return { ok: true, data: rows };
}

/** エリアは 1 行 1 つ。空行は落とし、並べた順を保つ */
function parseAreas(raw: unknown): ParseResult<string[]> {
  const names: string[] = [];
  const seen = new Set<string>();

  for (const value of Array.isArray(raw) ? raw : []) {
    if (typeof value !== "string") continue;
    const name = value.trim();
    if (name === "") continue;
    if (name.length > 50) return { ok: false, error: "エリア名が長すぎます" };
    // 同じ名前を 2 つ持てない（記録の指し先が曖昧になる）
    if (seen.has(name))
      return { ok: false, error: `エリア ${name} が重複しています` };
    seen.add(name);
    names.push(name);
  }

  if (names.length > MAX_TRIP_AREAS)
    return {
      ok: false,
      error: `エリアは ${MAX_TRIP_AREAS} 個まで登録できます`,
    };
  return { ok: true, data: names };
}

/** 旅行の入力を検証して保存用の形にする。失敗は、画面にそのまま出す文言で返す */
export function parseTripInput(raw: unknown): ParseResult<TripInput> {
  const body = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const parsed = parseInput(tripSchema, body);
  if (!parsed.ok) return parsed;

  const currencies = parseCurrencyRows(body.currencies);
  if (!currencies.ok) return currencies;

  const areas = parseAreas(body.areas);
  if (!areas.ok) return areas;

  return {
    ok: true,
    data: { ...parsed.data, currencies: currencies.data, areas: areas.data },
  };
}
