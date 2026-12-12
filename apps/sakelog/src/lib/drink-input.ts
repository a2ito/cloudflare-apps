import { z } from "zod";
import type { DrinkInput, SpecificValues } from "@/db/queries";
import {
  allowsField,
  CATEGORIES,
  categoryDef,
  SPECIFIC_FIELD_KEYS,
  SPECIFIC_FIELDS,
  type SpecificField,
} from "@/lib/categories";
import { MIN_YEAR, maxYear, toDate } from "@/lib/datetime";
import { optionalText, parseInput } from "@/lib/form";
import { parseIngredients } from "@/lib/ingredients";
import {
  DEFAULT_CURRENCY,
  normalizeCurrency,
  parseAmountToMinor,
} from "@/lib/money";
import { MAX_RATING, toRatingValue } from "@/lib/ratings";
import { normalizeShopUrl, SHOP_URL_EXAMPLE } from "@/lib/shop-url";

/**
 * 画面のフォームが送る形。ページアクションの型付けにだけ使い、値の検証は parseDrinkInput が行う
 * （先頭のメッセージだけを画面に出すため）。画面は欄をすべて文字列で送る。
 * 写真（photos）は multipart で届く File の配列。写真が無いときは JSON になりキー自体が無い。
 * 形が違っても 400 にせず、readPhotoFiles が File だけを拾う。
 */
export const drinkFormShape = z.object({
  name: z.string(),
  maker: z.string(),
  category: z.string(),
  style: z.string(),
  year: z.string(),
  abv: z.string(),
  ingredients: z.string(),
  country: z.string(),
  region: z.string(),
  price: z.string(),
  priceCurrency: z.string(),
  shop: z.string(),
  shopUrl: z.string(),
  drunkAt: z.string(),
  ratingOverall: z.string(),
  ratingAroma: z.string(),
  ratingTaste: z.string(),
  ratingFinish: z.string(),
  ratingValue: z.string(),
  note: z.string(),
  // 種類ごとの項目（SPECIFIC_FIELDS と 1 対 1）。どれを受けるかは種類で決まる（readSpecifics）
  ...(Object.fromEntries(
    SPECIFIC_FIELD_KEYS.map((key) => [key, z.string()]),
  ) as Record<SpecificField, z.ZodString>),
  photos: z.unknown().optional(),
});

/** 0 は「未評価」。フォームの select がその値を送ってくる */
const ratingFromForm = z.coerce
  .number()
  .int()
  .min(0)
  .max(MAX_RATING)
  .default(0);

const drinkSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "銘柄を入力してください")
    .max(200, "銘柄が長すぎます"),
  maker: optionalText(200),
  category: z.enum(CATEGORIES),
  style: optionalText(100),
  /** 空欄は「不明・年表記なし」。範囲は後段で見る */
  year: optionalText(4),
  /** アルコール度数。範囲は後段で見る */
  abv: optionalText(10),
  country: optionalText(100),
  region: optionalText(100),
  /** 材料はカンマ区切りで受ける。1 本に何種類も入るため */
  ingredients: optionalText(600),
  /** 通貨ごとの桁数が要るので、ここでは文字列のまま受けて後段で最小単位に直す */
  price: optionalText(30),
  priceCurrency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "通貨コードは 3 文字で入力してください")
    .default(DEFAULT_CURRENCY),
  shop: optionalText(200),
  shopUrl: optionalText(2000),
  /** 空欄は「まだ飲んでいない」 */
  drunkAt: optionalText(10),
  ratingOverall: ratingFromForm,
  ratingAroma: ratingFromForm,
  ratingTaste: ratingFromForm,
  ratingFinish: ratingFromForm,
  ratingValue: ratingFromForm,
  note: optionalText(2000),
});

type ParseResult<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * 種類ごとの項目を取り出す。
 *
 * その種類で意味を持たない項目は、フォームに出していなくても送られうるので捨てる
 * （ビールの記録に精米歩合が残っていると、あとから見て何の値か分からなくなる）。
 */
function readSpecifics(
  category: string,
  raw: Record<string, unknown>,
): ParseResult<SpecificValues> {
  const values: SpecificValues = {};

  for (const key of SPECIFIC_FIELD_KEYS) {
    if (!allowsField(category, key)) continue;
    const value = raw[key];
    const text = typeof value === "string" ? value.trim() : "";
    if (text === "") continue;

    const def = SPECIFIC_FIELDS[key];
    if (def.kind === "text") {
      values[key] = text.slice(0, 100);
      continue;
    }
    if (def.kind === "choice") {
      if (!(def.choices as readonly string[]).includes(text)) {
        return { ok: false, error: `${def.label}に入れられない値です` };
      }
      values[key] = text;
      continue;
    }

    // 日本酒度は "+3" のように符号付きで書かれる
    const num = Number(text.replace(/^\+/, ""));
    if (!Number.isFinite(num))
      return { ok: false, error: `${def.label}は数値で入力してください` };
    if (def.kind === "integer" && !Number.isInteger(num)) {
      return { ok: false, error: `${def.label}は整数で入力してください` };
    }
    if (num < def.min || num > def.max) {
      return {
        ok: false,
        error: `${def.label}は ${def.min} 〜 ${def.max} で入力してください`,
      };
    }
    values[key] = num;
  }

  return { ok: true, data: values };
}

/** 記録の入力を検証して保存用の形にする。失敗は、画面にそのまま出す文言で返す */
export function parseDrinkInput(raw: unknown): ParseResult<DrinkInput> {
  const parsed = parseInput(drinkSchema, raw);
  if (!parsed.ok) return parsed;
  const {
    category,
    style,
    year,
    abv,
    ingredients,
    price,
    priceCurrency,
    shopUrl,
    drunkAt,
    ...rest
  } = parsed.data;

  const def = categoryDef(category);

  // 年を持たない種類（ビールなど）に年が残っていると、あとから見て何の年か分からない
  let yearValue: number | undefined;
  if (year !== undefined && def.yearLabel) {
    const parsedYear = Number(year);
    if (
      !Number.isInteger(parsedYear) ||
      parsedYear < MIN_YEAR ||
      parsedYear > maxYear()
    ) {
      return {
        ok: false,
        error: `${def.yearLabel}は ${MIN_YEAR} 〜 ${maxYear()} で入力してください`,
      };
    }
    yearValue = parsedYear;
  }

  let abvValue: number | undefined;
  if (abv !== undefined) {
    const parsedAbv = Number(abv);
    if (!Number.isFinite(parsedAbv) || parsedAbv < 0 || parsedAbv > 100) {
      return { ok: false, error: "度数は 0 〜 100 で入力してください" };
    }
    abvValue = parsedAbv;
  }

  const specifics = readSpecifics(
    category,
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {},
  );
  if (!specifics.ok) return specifics;

  // リンクとして出すので、https の URL 以外は入れさせない
  let normalizedShopUrl: string | undefined;
  if (shopUrl !== undefined) {
    const normalized = normalizeShopUrl(shopUrl);
    if (!normalized)
      return {
        ok: false,
        error: `店の URL は https で入力してください（例: ${SHOP_URL_EXAMPLE}）`,
      };
    normalizedShopUrl = normalized;
  }

  const currency = normalizeCurrency(priceCurrency);
  let priceMinor: number | undefined;
  if (price !== undefined) {
    const minor = parseAmountToMinor(price, currency);
    if (minor === null)
      return { ok: false, error: "価格は 0 以上の数値で入力してください" };
    priceMinor = minor;
  }

  let drunkOn: string | undefined;
  if (drunkAt !== undefined) {
    const date = toDate(drunkAt);
    if (!date) return { ok: false, error: "飲んだ日の形式が不正です" };
    drunkOn = date;
  }

  return {
    ok: true,
    data: {
      ...rest,
      category,
      style,
      year: yearValue,
      abv: abvValue,
      ingredients: parseIngredients(ingredients),
      specifics: specifics.data,
      priceMinor,
      // 価格が無いのに通貨だけ残ると、あとから見て意味の無い値になる
      priceCurrency: priceMinor === undefined ? undefined : currency,
      shopUrl: normalizedShopUrl,
      drunkAt: drunkOn,
      ratingOverall: toRatingValue(rest.ratingOverall) ?? undefined,
      ratingAroma: toRatingValue(rest.ratingAroma) ?? undefined,
      ratingTaste: toRatingValue(rest.ratingTaste) ?? undefined,
      ratingFinish: toRatingValue(rest.ratingFinish) ?? undefined,
      ratingValue: toRatingValue(rest.ratingValue) ?? undefined,
    },
  };
}

/** フォームの photos から File だけを取り出す（File が 1 つだけでも配列でも受ける） */
export function readPhotoFiles(raw: unknown): File[] {
  const values = Array.isArray(raw) ? raw : [raw];
  return values.filter((value): value is File => value instanceof File);
}
