import type { PriceRecord, Product, SpecField } from "@/db/schema";

/**
 * 画面に渡す形。drizzle の行をそのまま返すと、画面に要らない列（作成日時など）までブラウザに渡る。
 * 画面（.tsx）が使う列だけを詰め替える。画面のコンポーネントがこの型を受ける
 * （型だけを import するので、db のドライバはブラウザ用のバンドルに混ざらない）。
 */

export type FieldView = Pick<
  SpecField,
  "id" | "categoryId" | "name" | "unit" | "kind" | "better" | "quickFilter"
>;

export function toFieldView({
  id,
  categoryId,
  name,
  unit,
  kind,
  better,
  quickFilter,
}: SpecField): FieldView {
  return { id, categoryId, name, unit, kind, better, quickFilter };
}

export type ProductView = Pick<
  Product,
  "id" | "categoryId" | "name" | "maker" | "imageKey" | "memo"
>;

export function toProductView({
  id,
  categoryId,
  name,
  maker,
  imageKey,
  memo,
}: Product): ProductView {
  return { id, categoryId, name, maker, imageKey, memo };
}

export type RecordView = Pick<
  PriceRecord,
  "id" | "store" | "price" | "used" | "recordedAt" | "url" | "memo"
>;
