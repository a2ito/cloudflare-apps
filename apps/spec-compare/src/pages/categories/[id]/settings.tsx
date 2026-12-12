import { Link } from "@void/react";
import {
  DefaultCostForm,
  DeleteCategoryForm,
  RenameCategoryForm,
  ScoreWeightsForm,
} from "@/components/category-forms";
import { FieldManager } from "@/components/field-manager";
import type { Props } from "./settings.server";

export default function CategorySettingsPage({ category, fields }: Props) {
  const id = category.id;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <Link
          href={`/categories/${id}`}
          className="text-sm text-zinc-500 hover:underline"
        >
          ← {category.name}の比較表
        </Link>
        <h1 className="text-xl font-bold">カテゴリの設定</h1>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">名前</h2>
        <RenameCategoryForm category={category} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">スペック項目</h2>
        <p className="text-sm text-zinc-500">
          比較表の列になります。上にある項目ほど左に出ます。
        </p>
        <FieldManager categoryId={id} fields={fields} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">既定のコスパ</h2>
        <p className="text-sm text-zinc-500">
          比較表を開いたときに出すコスパ列です。比較表の「絞り込み・コスパ」で一時的に切り替えられます。
        </p>
        <DefaultCostForm category={category} fields={fields} />
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">総合スコアの重み</h2>
        <p className="text-sm text-zinc-500">
          0〜10 で、大きいほどスコアで重く見ます。0
          の項目はスコアに入れません。1 つでも 0
          より大きければ、比較表は総合スコアの高い順（ランキング）で開きます。
          比べない項目とテキストの項目は選べません。
        </p>
        <ScoreWeightsForm category={category} fields={fields} />
      </section>

      <section className="space-y-2 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <h2 className="font-semibold">削除</h2>
        <p className="text-sm text-zinc-500">
          商品が残っているカテゴリは削除できません。
        </p>
        <DeleteCategoryForm category={category} />
      </section>
    </div>
  );
}
