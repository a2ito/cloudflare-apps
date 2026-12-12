import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getCategory, listCompareItems, listFields } from "@/db/queries";
import {
  compare,
  hasScore,
  makerChips,
  parseCompareQuery,
  parseIncludeUsed,
  quickFilterChips,
  type QuickChip,
  type ScoreWeights,
} from "@/lib/compare";
import { parseId, searchRecord } from "@/lib/params";
import {
  deleteProduct,
  setProductFavorite,
  setProductHidden,
} from "@/server/actions/products";
import { setRecordSoldOut } from "@/server/actions/records";
import { moveField } from "@/server/actions/fields";
import { pageAction } from "@/server/page-action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/**
 * チップの params は「消す」を undefined で表す。JSON に載せると undefined のキーが落ちて
 * 「消す」が伝わらないので、値の無い配列（= 消す）にして渡す
 */
function serializableChips(chips: readonly QuickChip[]) {
  return chips.map(({ label, params, active }) => ({
    label,
    active,
    params: Object.fromEntries(
      Object.entries(params).map(([key, value]) => [key, value ?? []]),
    ) as Record<string, string | string[]>,
  }));
}

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const id = parseId(c.req.param("id"));
  if (id === null) return c.notFound();

  const db = await getDb();
  const sp = searchRecord(new URL(c.req.url).searchParams);
  const [category, fields, items] = await Promise.all([
    getCategory(db, id),
    listFields(db, id),
    listCompareItems(db, id, parseIncludeUsed(sp)),
  ]);
  if (!category) return c.notFound();

  const weights: ScoreWeights = {
    price: category.priceScoreWeight,
    fields: Object.fromEntries(fields.map((f) => [f.id, f.scoreWeight])),
  };
  const query = parseCompareQuery(
    sp,
    fields,
    category.defaultCostFieldId,
    hasScore(fields, weights),
  );
  const { rows, best, scores, ranks } = compare(items, fields, query, weights);

  // 簡易フィルタのチップは全商品から作る（絞り込んだあとの商品だけだと、選べる値が減るため）。
  // メーカーはスペック項目ではないが、どのカテゴリでもよく絞るので先頭に出す。1 社だけなら絞り込みにならないので出さない
  const makers = makerChips(items, query);
  const quickRows = [
    ...(makers.length > 1
      ? [{ key: "maker", name: "メーカー", chips: serializableChips(makers) }]
      : []),
    ...fields
      .filter((f) => f.quickFilter)
      .map((f) => ({
        key: `f${f.id}`,
        name: f.name,
        chips: serializableChips(quickFilterChips(items, f, query)),
      })),
  ].filter((r) => r.chips.length > 0);

  // 画面に要る列だけを詰め替える
  return {
    category: { id: category.id, name: category.name },
    fields: fields.map(({ id, name, unit, kind, better, quickFilter }) => ({
      id,
      name,
      unit,
      kind,
      better,
      quickFilter,
    })),
    itemCount: items.length,
    rows,
    // Map は JSON に載らないので、組の配列にして渡す（画面で Map に戻す）
    best: [...best],
    scores: scores ? [...scores] : null,
    ranks: ranks ? [...ranks] : null,
    costFieldId: query.costFieldId ?? null,
    quickRows,
    quickFieldIds: fields.filter((f) => f.quickFilter).map((f) => f.id),
    query,
    params: sp,
  };
});

/** 比較表の行と列の操作。成功したら何も返さず、Void が loader を読み直して表を作り直す */
export const actions = {
  setFavorite: pageAction(setProductFavorite),
  setHidden: pageAction(setProductHidden),
  deleteProduct: pageAction(deleteProduct),
  setRecordSoldOut: pageAction(setRecordSoldOut),
  moveField: pageAction(moveField),
};
