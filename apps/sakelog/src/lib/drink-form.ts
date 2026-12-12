import type { z } from "zod";
import { SPECIFIC_FIELD_KEYS, type SpecificField } from "@/lib/categories";
import type { drinkFormShape } from "@/lib/drink-input";
import type { DrinkView } from "@/lib/drink-view";
import { formatIngredients } from "@/lib/ingredients";
import { DEFAULT_CURRENCY, minorToInput, normalizeCurrency } from "@/lib/money";
import { RATING_AXES, ratingFieldName } from "@/lib/ratings";

/** フォームが持つ値。欄はすべて文字列で持つ（写真だけ File の配列） */
export type DrinkFormValues = Omit<z.infer<typeof drinkFormShape>, "photos"> & {
  photos: File[];
};

const text = (value: string | null | undefined): string => value ?? "";
const num = (value: number | null | undefined): string =>
  value === null || value === undefined ? "" : String(value);
/** 種類ごとの項目は数値も文字列（蒸留方式など）も混ざるので、どちらも文字列にする */
const scalar = (value: string | number | null | undefined): string =>
  value === null || value === undefined ? "" : String(value);

/**
 * フォームの初期値。編集なら保存済みの値を、新規なら空欄（飲んだ日は今日）を入れる。
 * 「今日」は loader で決めて渡す（SSR とハイドレーションでずれないように）。
 */
export function initialDrinkForm(
  drink: DrinkView | undefined,
  todayStr: string,
): DrinkFormValues {
  const currency = normalizeCurrency(drink?.priceCurrency ?? DEFAULT_CURRENCY);
  const ratings = Object.fromEntries(
    RATING_AXES.map((axis) => {
      const field = ratingFieldName(axis.key);
      // 0 は「未評価」。select がその値を送ってくる
      return [field, String(drink?.[field] ?? 0)];
    }),
  ) as Pick<DrinkFormValues, ReturnType<typeof ratingFieldName>>;
  const specifics = Object.fromEntries(
    SPECIFIC_FIELD_KEYS.map((key) => [key, scalar(drink?.[key])]),
  ) as Record<SpecificField, string>;

  return {
    name: text(drink?.name),
    maker: text(drink?.maker),
    category: drink?.category ?? "wine",
    style: text(drink?.style),
    year: num(drink?.year),
    abv: num(drink?.abv),
    ingredients: formatIngredients(drink?.ingredients.map((i) => i.name) ?? []),
    country: text(drink?.country),
    region: text(drink?.region),
    price:
      drink?.priceMinor != null ? minorToInput(drink.priceMinor, currency) : "",
    priceCurrency: currency,
    shop: text(drink?.shop),
    shopUrl: text(drink?.shopUrl),
    drunkAt: drink ? text(drink.drunkAt) : todayStr,
    note: text(drink?.note),
    ...ratings,
    ...specifics,
    photos: [],
  };
}
