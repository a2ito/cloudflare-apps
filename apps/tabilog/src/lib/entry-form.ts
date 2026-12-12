import type { z } from "zod";
import type { entryFormShape } from "@/lib/entry-input";
import { DEFAULT_CURRENCY, minorToInput, normalizeCurrency } from "@/lib/money";
import type { EntryView, TripView } from "@/lib/trip-view";

/** フォームが持つ値。欄はすべて文字列で持つ（写真だけ File の配列） */
export type EntryFormValues = Omit<z.infer<typeof entryFormShape>, "photos"> & {
  photos: File[];
};

/** 金額を入力できる通貨。旅行に登録した現地通貨と、いつでも使える円 */
export function currencyChoices(trip: TripView): string[] {
  return [...trip.currencies.map((c) => c.code), DEFAULT_CURRENCY];
}

/**
 * フォームの初期値。編集なら保存済みの値を、新規なら空欄（日時は現在）を入れる。
 * 「いま」は loader で決めて渡す（SSR とハイドレーションでずれないように）。
 */
export function initialEntryForm(
  trip: TripView,
  entry: EntryView | undefined,
  nowStr: string,
): EntryFormValues {
  // 現地で払うとは限らない（日本で先に払った宿代など）ので、入力通貨は記録ごとに持つ
  const currency = normalizeCurrency(
    entry?.amountCurrency ?? currencyChoices(trip)[0] ?? DEFAULT_CURRENCY,
  );
  return {
    kind: entry?.kind ?? "food",
    title: entry?.title ?? "",
    areaId: String(entry?.areaId ?? 0),
    place: entry?.place ?? "",
    mapUrl: entry?.mapUrl ?? "",
    amount:
      entry?.amountMinor != null
        ? minorToInput(entry.amountMinor, currency)
        : "",
    amountCurrency: currency,
    happenedAt: entry?.happenedAt ?? nowStr,
    rating: String(entry?.rating ?? 0),
    note: entry?.note ?? "",
    photos: [],
  };
}
