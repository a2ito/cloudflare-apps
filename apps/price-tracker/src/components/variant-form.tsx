import { action } from "@void/react";
import type { Unit, Variant } from "@/db/schema";
import type { SendAction } from "@/lib/use-action";
import { ActionForm, Field, inputClass, LinkButton, SubmitButton } from "./ui";

/** 荷姿の入力欄。商品の登録フォームでも使う */
export function VariantFields({
  variant,
  unit,
}: {
  variant?: Variant;
  unit?: Unit;
}) {
  return (
    <>
      <Field
        label={unit ? `1 個あたりの容量（${unit}）` : "1 個あたりの容量"}
        hint="容量や入数が違う荷姿は、商品ページで追加する"
      >
        <input
          name="amount"
          type="number"
          inputMode="decimal"
          min={0.01}
          step="any"
          required
          defaultValue={variant?.amount ?? ""}
          className={inputClass}
          placeholder="例: 350"
        />
      </Field>
      <Field label="入数" hint="6 缶パックなら 6。単品なら 1">
        <input
          name="count"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          defaultValue={variant?.count ?? 1}
          className={inputClass}
        />
      </Field>
    </>
  );
}

type Props = {
  productId: number;
  unit: Unit;
  /** 渡すと編集フォームになる */
  variant?: Variant;
};

export function VariantForm({ productId, unit, variant }: Props) {
  const isEdit = variant !== undefined;

  // 追加は商品ページ、編集は荷姿の編集ページのアクションへ送る（編集は成功すると商品ページへ戻る）
  const send: SendAction = (data) =>
    variant
      ? action("/products/[id]/variants/[variantId]/edit", {
          params: { id: String(productId), variantId: String(variant.id) },
          data,
        })
      : action("/products/[id]?createVariant", {
          params: { id: String(productId) },
          data,
        });

  return (
    <ActionForm
      send={send}
      successMessage={isEdit ? undefined : "荷姿を追加しました"}
      // 追加に成功したら入力欄を初期状態へ戻す
      onSuccess={(form) => {
        if (!isEdit) form.reset();
      }}
      className="space-y-4"
    >
      <input type="hidden" name="productId" value={productId} />
      {variant && <input type="hidden" name="id" value={variant.id} />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <VariantFields variant={variant} unit={unit} />
      </div>
      <div className="flex gap-3">
        <SubmitButton pendingText="保存中…">
          {isEdit ? "更新する" : "荷姿を追加する"}
        </SubmitButton>
        {isEdit && (
          <LinkButton href={`/products/${productId}`}>キャンセル</LinkButton>
        )}
      </div>
    </ActionForm>
  );
}
