import { Link } from "@void/react";
import { FavoriteButton } from "@/components/favorite-button";
import { RecordForm } from "@/components/record-form";
import {
  ActionButton,
  ActionForm,
  ConfirmForm,
  DangerButton,
  LinkButton,
  SoldOutBadge,
  UsedBadge,
} from "@/components/ui";
import { formatSpec, formatYen } from "@/lib/compare";
import type { FieldView } from "@/lib/views";
import { imageUrl } from "@/lib/image-url";
import { linkHostname } from "@/lib/url";
import type { Props } from "./[id].server";

export default function ProductPage({
  product,
  fields,
  specs,
  soldOut,
  best,
  records,
  stores,
  today,
}: Props) {
  const id = product.id;
  const params = { id: String(id) };
  const specOf = new Map(specs.map((s) => [s.fieldId, s]));

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="h-48 w-48 flex-none overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800">
          {product.imageKey ? (
            <img
              src={imageUrl(product.imageKey)}
              alt={product.name}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-4xl text-zinc-400">
              📦
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <Link
            href={`/categories/${product.categoryId}`}
            className="text-sm text-zinc-500 hover:underline"
          >
            ← {product.categoryName}の比較表
          </Link>
          <h1 className="flex flex-wrap items-center gap-x-1 text-2xl font-bold">
            <FavoriteButton
              id={id}
              favorite={product.favorite}
              target={{ url: "/products/[id]?setFavorite", params }}
            />
            {/* 出品が全部売れたら売り切れ */}
            {soldOut && <SoldOutBadge />}
            {product.name}
            {product.hidden && (
              <span className="ml-2 rounded bg-zinc-200 px-1.5 align-middle text-xs font-normal text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300">
                非表示中
              </span>
            )}
          </h1>
          {product.maker && (
            <p className="text-sm text-zinc-500">{product.maker}</p>
          )}
          {best && (
            <p className="text-lg">
              最安値 {best.used && <UsedBadge />}
              <span className="font-bold text-indigo-700 dark:text-indigo-400">
                {formatYen(best.price)}
              </span>
              <span className="ml-2 text-sm text-zinc-500">
                {best.store} ・ {best.recordedAt}
              </span>
            </p>
          )}
          {product.memo && (
            <p className="text-sm whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
              {product.memo}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <LinkButton href={`/products/${id}/edit`}>編集</LinkButton>
            <ActionForm url="/products/[id]?setHidden" params={params}>
              <input type="hidden" name="id" value={id} />
              <input
                type="hidden"
                name="hidden"
                value={product.hidden ? "0" : "1"}
              />
              <ActionButton className="inline-flex items-center justify-center rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800">
                {product.hidden ? "比較表に戻す" : "比較表から隠す"}
              </ActionButton>
            </ActionForm>
            <ConfirmForm
              url="/products/[id]?deleteProduct"
              params={params}
              message={`「${product.name}」を削除しますか？\nスペックと価格の記録も消えます。`}
            >
              <input type="hidden" name="id" value={id} />
              <DangerButton>削除</DangerButton>
            </ConfirmForm>
          </div>
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">スペック</h2>
        {fields.length === 0 ? (
          <p className="text-sm text-zinc-500">
            スペック項目がありません。
            <Link
              href={`/categories/${product.categoryId}/settings`}
              className="text-indigo-700 hover:underline dark:text-indigo-400"
            >
              カテゴリの設定
            </Link>
            で追加できます
          </p>
        ) : (
          <dl className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
            {fields.map((f: FieldView) => {
              const spec = specOf.get(f.id);
              const text = formatSpec(f, spec?.cell ?? undefined);
              const rank = spec?.rank ?? null;
              return (
                <div
                  key={f.id}
                  className="flex items-baseline justify-between gap-4 px-4 py-2 text-sm"
                >
                  <dt className="text-zinc-600 dark:text-zinc-400">{f.name}</dt>
                  <dd className="text-right">
                    {text ?? <span className="text-zinc-400">未入力</span>}
                    {/* カテゴリの中での位置が分かると、比較表を開かなくても強み・弱みが見える */}
                    {rank && (
                      <span
                        className={`ml-2 text-xs ${rank.rank === 1 ? "font-semibold text-indigo-700 dark:text-indigo-400" : "text-zinc-500"}`}
                      >
                        {rank.total} 件中 {rank.rank} 位
                      </span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">価格の記録</h2>
        {records.length === 0 ? (
          <p className="text-sm text-zinc-500">まだ記録がありません</p>
        ) : (
          <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
            {records.map((r) => {
              const host = linkHostname(r.url);
              return (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className={r.soldOut ? "opacity-50" : undefined}>
                      {r.soldOut && <SoldOutBadge />}
                      {r.used && <UsedBadge />}
                      <span
                        className={`font-semibold ${r.id === best?.id ? "text-indigo-700 dark:text-indigo-400" : ""}`}
                      >
                        {formatYen(r.price)}
                      </span>
                      <span className="ml-2">{r.store}</span>
                      {r.id === best?.id && (
                        <span className="ml-2 rounded bg-indigo-600 px-1.5 text-xs text-white">
                          最安
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {r.recordedAt}
                      {host && r.url && (
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 text-indigo-700 hover:underline dark:text-indigo-400"
                        >
                          {host}
                        </a>
                      )}
                      {r.memo && <span className="ml-2">{r.memo}</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* 売れた出品は消さずに印を付ける。相場として残し、最安値の候補からだけ外す */}
                    {r.isLatest ? (
                      <ActionForm
                        url="/products/[id]?setRecordSoldOut"
                        params={params}
                      >
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="productId" value={id} />
                        <input
                          type="hidden"
                          name="soldOut"
                          value={r.soldOut ? "0" : "1"}
                        />
                        <ActionButton
                          title={
                            r.soldOut
                              ? "この出品を在庫ありに戻す"
                              : "この出品だけを売り切れにする（全部売れたら商品が売り切れになる）"
                          }
                          className="text-zinc-500 hover:underline"
                        >
                          {r.soldOut ? "在庫ありに戻す" : "出品が売れた"}
                        </ActionButton>
                      </ActionForm>
                    ) : (
                      <span
                        title="同じ出品の新しい記録があるので、比較表には使っていません"
                        className="text-xs text-zinc-400"
                      >
                        以前の記録
                      </span>
                    )}
                    <Link
                      href={`/products/${id}/records/${r.id}/edit`}
                      className="text-zinc-500 hover:underline"
                    >
                      編集
                    </Link>
                    <ConfirmForm
                      url="/products/[id]?deleteRecord"
                      params={params}
                      message={`${r.store} の ${formatYen(r.price)} を削除しますか？`}
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="productId" value={id} />
                      <DangerButton>削除</DangerButton>
                    </ConfirmForm>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <h3 className="mb-3 text-sm font-semibold">価格を記録する</h3>
          <RecordForm
            target={{ url: "/products/[id]?createRecord", params }}
            productId={id}
            stores={stores}
            today={today}
          />
        </div>
      </section>
    </div>
  );
}
