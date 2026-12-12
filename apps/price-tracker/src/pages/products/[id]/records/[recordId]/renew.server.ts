import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getProduct, getRecord, getVariant, listStores } from "@/db/queries";
import { fail, succeed } from "@/lib/action-result";
import { parsePathId } from "@/lib/form";
import { defineFormAction } from "@/server/action";
import { createRecord } from "@/server/actions/records";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/**
 * 同じ店の価格を更新する。元の記録は書き換えず、店舗などを引き継いだ新しい記録を足す。
 * 古い価格を残しておかないと最安値の更新履歴がたどれなくなるため
 */
export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  const productId = parsePathId(c.req.param("id"));
  const sourceId = parsePathId(c.req.param("recordId"));
  if (productId === null || sourceId === null) return c.notFound();

  const db = await getDb();
  const [product, record, stores] = await Promise.all([
    getProduct(db, productId),
    getRecord(db, sourceId),
    listStores(db),
  ]);
  if (!product || !record) return c.notFound();
  const variant = await getVariant(db, record.variantId);
  // 別の商品の記録を引き継がせない
  if (!variant || variant.productId !== productId) return c.notFound();

  return { product, record, variant, stores };
});

/** 新しい価格を記録する（createRecord）。記録したら、履歴と並べて確かめられるよう商品ページへ戻る */
export const action = defineFormAction(async (formData) => {
  const result = await createRecord(formData);
  if (!result.ok) return result;
  const productId = parsePathId(String(formData.get("productId")));
  // createRecord が productId を検証済みなので、ここに来ることは無い
  if (productId === null) return fail("商品が見つかりません");
  return succeed(`/products/${productId}`);
});
