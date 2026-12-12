import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { priceRecords, products } from "@/db/schema";
import { isDate } from "@/lib/date";
import {
  idFromForm,
  optionalText,
  optionalUrl,
  parseForm,
  type ActionOutcome,
} from "@/lib/form";

const recordSchema = z.object({
  productId: idFromForm,
  store: z.string().trim().min(1, "店舗名を入力してください").max(100),
  price: z.coerce
    .number()
    .int("価格は整数で入力してください")
    .positive("価格は 1 円以上で入力してください"),
  // チェックボックスは外すと送られてこないので、値が無ければ新品とみなす
  used: z
    .literal("1")
    .optional()
    .transform((v) => v === "1"),
  recordedAt: z.string().refine(isDate, "日付の形式が不正です"),
  url: optionalUrl,
  memo: optionalText,
});

export async function createRecord(formData: FormData): Promise<ActionOutcome> {
  const parsed = parseForm(recordSchema, formData);
  if (!parsed.ok) return { error: parsed.error };

  const db = await getDb();
  const product = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, parsed.data.productId))
    .limit(1);
  if (product.length === 0) return { error: "商品が見つかりません" };

  // 売り切れの印は付けない。売れた出品に新しい値段を記録したら、また売り出されたものとして最新の記録が効く
  await db.insert(priceRecords).values({
    productId: parsed.data.productId,
    store: parsed.data.store,
    price: parsed.data.price,
    used: parsed.data.used,
    recordedAt: parsed.data.recordedAt,
    url: parsed.data.url ?? null,
    memo: parsed.data.memo ?? null,
  });

  return { ok: true };
}

export async function updateRecord(formData: FormData): Promise<ActionOutcome> {
  const parsed = parseForm(recordSchema.extend({ id: idFromForm }), formData);
  if (!parsed.ok) return { error: parsed.error };

  const db = await getDb();
  // 別の商品の記録を書き換えさせない
  const updated = await db
    .update(priceRecords)
    .set({
      store: parsed.data.store,
      price: parsed.data.price,
      used: parsed.data.used,
      recordedAt: parsed.data.recordedAt,
      url: parsed.data.url ?? null,
      memo: parsed.data.memo ?? null,
    })
    .where(
      and(
        eq(priceRecords.id, parsed.data.id),
        eq(priceRecords.productId, parsed.data.productId),
      ),
    )
    .returning({ id: priceRecords.id });
  if (updated.length === 0) return { error: "価格の記録が見つかりません" };

  return { redirect: `/products/${parsed.data.productId}` };
}

export async function deleteRecord(formData: FormData): Promise<ActionOutcome> {
  const parsed = parseForm(
    z.object({ id: idFromForm, productId: idFromForm }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };

  const db = await getDb();
  await db
    .delete(priceRecords)
    .where(
      and(
        eq(priceRecords.id, parsed.data.id),
        eq(priceRecords.productId, parsed.data.productId),
      ),
    );
  return { ok: true };
}

/** 出品が売れた・在庫が切れたときに印を付ける（外せば戻る）。記録は相場として残し、最安値の候補からだけ外す */
export async function setRecordSoldOut(
  formData: FormData,
): Promise<ActionOutcome> {
  const parsed = parseForm(
    z.object({
      id: idFromForm,
      productId: idFromForm,
      soldOut: z.enum(["0", "1"]),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };

  const db = await getDb();
  // 別の商品の記録を書き換えさせない
  const updated = await db
    .update(priceRecords)
    .set({ soldOut: parsed.data.soldOut === "1" })
    .where(
      and(
        eq(priceRecords.id, parsed.data.id),
        eq(priceRecords.productId, parsed.data.productId),
      ),
    )
    .returning({ id: priceRecords.id });
  if (updated.length === 0) return { error: "価格の記録が見つかりません" };

  return { ok: true };
}
