import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getProduct, getVariant } from "@/db/queries";
import { parsePathId } from "@/lib/form";
import { defineFormAction } from "@/server/action";
import { updateVariant } from "@/server/actions/variants";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  if (!(await requireUser(c))) return c.redirect("/login");
  const productId = parsePathId(c.req.param("id"));
  const variantId = parsePathId(c.req.param("variantId"));
  if (productId === null || variantId === null) return c.notFound();

  const db = await getDb();
  const [product, variant] = await Promise.all([
    getProduct(db, productId),
    getVariant(db, variantId),
  ]);
  if (!product || !variant) return c.notFound();
  // 別の商品の荷姿を編集させない
  if (variant.productId !== productId) return c.notFound();

  return { product, variant };
});

/** 荷姿の更新。成功したら商品ページへ戻る */
export const action = defineFormAction(updateVariant);
