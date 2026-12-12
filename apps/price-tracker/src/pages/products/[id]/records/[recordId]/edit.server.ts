import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getProduct, getRecord, getVariant, listStores } from "@/db/queries";
import { parsePathId } from "@/lib/form";
import { defineFormAction } from "@/server/action";
import { updateRecord } from "@/server/actions/records";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  const productId = parsePathId(c.req.param("id"));
  const recordId = parsePathId(c.req.param("recordId"));
  if (productId === null || recordId === null) return c.notFound();

  const db = await getDb();
  const [product, record, stores] = await Promise.all([
    getProduct(db, productId),
    getRecord(db, recordId),
    listStores(db),
  ]);
  if (!product || !record) return c.notFound();
  const variant = await getVariant(db, record.variantId);
  // 別の商品の記録を編集させない
  if (!variant || variant.productId !== productId) return c.notFound();

  return { product, record, variant, stores };
});

/** 価格記録の更新（写真の差し替え・削除を含む）。成功したら商品ページへ戻る */
export const action = defineFormAction(updateRecord);
