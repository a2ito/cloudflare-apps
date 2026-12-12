import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { fail, succeed, type ActionResult } from "@/lib/action-result";
import { getDb } from "@/db";
import { priceRecords, variants } from "@/db/schema";
import {
  idFromForm,
  optionalPositiveNumber,
  optionalText,
  optionalUrl,
  parseForm,
} from "@/lib/form";
import { releaseImage } from "@/lib/image-cleanup";
import { storeImage } from "@/lib/images";

const recordSchema = z.object({
  /** 再検証と遷移先にだけ使う。記録が紐づくのは荷姿 */
  productId: idFromForm,
  variantId: idFromForm,
  store: z.string().trim().min(1, "店舗名を入力してください").max(100),
  price: z.coerce
    .number()
    .int("価格は整数で入力してください")
    .positive("価格は 1 円以上で入力してください"),
  quantity: z.coerce.number().int().positive().default(1),
  /** 1 個あたりの容量の上書き。空欄なら荷姿の容量を使う */
  amount: optionalPositiveNumber("容量"),
  recordedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "日付の形式が不正です"),
  url: optionalUrl,
  memo: optionalText,
});

function imageFile(formData: FormData): File | null {
  const value = formData.get("image");
  return value instanceof File ? value : null;
}

export async function createRecord(formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(recordSchema, formData);
  if (!parsed.ok) return fail(parsed.error);

  const db = await getDb();
  // 別の商品の荷姿へ記録させない
  const variant = await db
    .select({ id: variants.id })
    .from(variants)
    .where(
      and(
        eq(variants.id, parsed.data.variantId),
        eq(variants.productId, parsed.data.productId),
      ),
    )
    .limit(1);
  if (variant.length === 0) return fail("荷姿が見つかりません");

  let imageKey: string | null = null;
  try {
    imageKey = await storeImage(imageFile(formData));
  } catch (e) {
    return fail(e instanceof Error ? e.message : "画像の保存に失敗しました");
  }

  await db.insert(priceRecords).values({
    variantId: parsed.data.variantId,
    store: parsed.data.store,
    price: parsed.data.price,
    quantity: parsed.data.quantity,
    amount: parsed.data.amount ?? null,
    recordedAt: parsed.data.recordedAt,
    url: parsed.data.url ?? null,
    imageKey,
    memo: parsed.data.memo ?? null,
  });
  return succeed();
}

export async function updateRecord(formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(
    recordSchema.extend({ id: idFromForm, removeImage: z.string().optional() }),
    formData,
  );
  if (!parsed.ok) return fail(parsed.error);

  const db = await getDb();
  const current = (
    await db
      .select()
      .from(priceRecords)
      .where(eq(priceRecords.id, parsed.data.id))
      .limit(1)
  )[0];
  if (!current) return fail("価格記録が見つかりません");

  let imageKey = current.imageKey;
  try {
    const newKey = await storeImage(imageFile(formData));
    if (newKey) imageKey = newKey;
    else if (parsed.data.removeImage === "on") imageKey = null;
  } catch (e) {
    return fail(e instanceof Error ? e.message : "画像の保存に失敗しました");
  }

  await db
    .update(priceRecords)
    .set({
      store: parsed.data.store,
      price: parsed.data.price,
      quantity: parsed.data.quantity,
      amount: parsed.data.amount ?? null,
      recordedAt: parsed.data.recordedAt,
      url: parsed.data.url ?? null,
      imageKey,
      memo: parsed.data.memo ?? null,
    })
    .where(eq(priceRecords.id, parsed.data.id));

  // 参照が切れたことを確かめてから消すため、DB を更新したあとに片付ける
  if (imageKey !== current.imageKey) await releaseImage(db, current.imageKey);
  return succeed(`/products/${parsed.data.productId}`);
}

export async function deleteRecord(formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(
    z.object({ id: idFromForm, productId: idFromForm }),
    formData,
  );
  if (!parsed.ok) return fail(parsed.error);

  const db = await getDb();
  const current = (
    await db
      .select()
      .from(priceRecords)
      .where(eq(priceRecords.id, parsed.data.id))
      .limit(1)
  )[0];
  // 画像を共有している行を巻き添えにしないよう、行を消したあとに R2 を片付ける
  await db.delete(priceRecords).where(eq(priceRecords.id, parsed.data.id));
  if (current) await releaseImage(db, current.imageKey);
  return succeed();
}
