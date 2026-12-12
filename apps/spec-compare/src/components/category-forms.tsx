import { costLabel, isCostField, isRankable } from "@/lib/compare";
import type { FieldKind } from "@/lib/field-kinds";
import { PRESETS } from "@/lib/presets";
import {
  ActionForm,
  ConfirmForm,
  DangerButton,
  Field,
  FormMessage,
  inputClass,
  SubmitButton,
} from "./ui";

/** 設定画面が受け取るカテゴリ。画面に要る列だけ */
export type CategoryView = {
  id: number;
  name: string;
  defaultCostFieldId: number | null;
  priceScoreWeight: number;
};

/** 設定画面が受け取るスペック項目。画面に要る列だけ */
export type SettingsField = {
  id: number;
  name: string;
  unit: string | null;
  kind: FieldKind;
  better: "higher" | "lower" | "none";
  scoreWeight: number;
};

/** カテゴリを作って、その比較表へ移る（ホームの画面。アクションは / の createCategory） */
export function CreateCategoryForm() {
  return (
    <ActionForm url="/?createCategory" messages="manual" className="space-y-3">
      <FormMessage />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="カテゴリ名">
          <input
            name="name"
            required
            maxLength={50}
            placeholder="例: ノート PC"
            className={inputClass}
          />
        </Field>
        <Field
          label="スペック項目のひな形"
          hint="あとから項目を足したり消したりできます"
        >
          <select name="preset" defaultValue="" className={inputClass}>
            <option value="">なし（自分で項目を作る）</option>
            {PRESETS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}（{p.fields.map((f) => f.name).join("・")}）
              </option>
            ))}
          </select>
        </Field>
      </div>
      <SubmitButton pendingText="作成中…">カテゴリを作る</SubmitButton>
    </ActionForm>
  );
}

export function RenameCategoryForm({ category }: { category: CategoryView }) {
  return (
    <ActionForm
      url="/categories/[id]/settings?renameCategory"
      params={{ id: String(category.id) }}
      success="変更しました"
      messages="manual"
      className="space-y-2"
    >
      <input type="hidden" name="id" value={category.id} />
      <div className="flex gap-2">
        <input
          name="name"
          defaultValue={category.name}
          required
          maxLength={50}
          className={inputClass}
          aria-label="カテゴリ名"
        />
        <SubmitButton pendingText="…">変更</SubmitButton>
      </div>
      <FormMessage />
    </ActionForm>
  );
}

export function DeleteCategoryForm({ category }: { category: CategoryView }) {
  return (
    <ConfirmForm
      url="/categories/[id]/settings?deleteCategory"
      params={{ id: String(category.id) }}
      message={`「${category.name}」を削除しますか？\nスペック項目も一緒に消えます。`}
      messages="manual"
      className="space-y-2"
    >
      <input type="hidden" name="id" value={category.id} />
      <FormMessage />
      <DangerButton>カテゴリを削除</DangerButton>
    </ConfirmForm>
  );
}

/** 比較表を開いたときに出すコスパ列。選べるのは大きいほど良い数値の項目だけ */
export function DefaultCostForm({
  category,
  fields,
}: {
  category: CategoryView;
  fields: readonly SettingsField[];
}) {
  const costFields = fields.filter(isCostField);
  if (costFields.length === 0)
    return (
      <p className="text-sm text-zinc-500">
        大きいほど良い数値の項目を作ると選べます。
      </p>
    );
  return (
    <ActionForm
      url="/categories/[id]/settings?setDefaultCostField"
      params={{ id: String(category.id) }}
      success="変更しました"
      messages="manual"
      className="space-y-2"
    >
      <input type="hidden" name="id" value={category.id} />
      <div className="flex gap-2">
        <select
          name="fieldId"
          defaultValue={category.defaultCostFieldId ?? ""}
          className={inputClass}
          aria-label="既定のコスパの基準"
        >
          <option value="">出さない</option>
          {costFields.map((f) => (
            <option key={f.id} value={f.id}>
              {costLabel(f)}の価格
            </option>
          ))}
        </select>
        <SubmitButton pendingText="…">変更</SubmitButton>
      </div>
      <FormMessage />
    </ActionForm>
  );
}

/** 総合スコアの重み。比べられる項目（大きい / 小さいほど良い）と最安値に 0〜10 を付ける */
export function ScoreWeightsForm({
  category,
  fields,
}: {
  category: CategoryView;
  fields: readonly SettingsField[];
}) {
  const rows = [
    { name: "w_price", label: "最安値", weight: category.priceScoreWeight },
    ...fields.filter(isRankable).map((f) => ({
      name: `w_${f.id}`,
      label: f.name,
      weight: f.scoreWeight,
    })),
  ];
  return (
    <ActionForm
      url="/categories/[id]/settings?setScoreWeights"
      params={{ id: String(category.id) }}
      success="変更しました"
      messages="manual"
      className="space-y-3"
    >
      <input type="hidden" name="id" value={category.id} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {rows.map((r) => (
          <label key={r.name} className="block space-y-1 text-sm">
            <span className="block truncate font-medium text-zinc-700 dark:text-zinc-300">
              {r.label}
            </span>
            <input
              name={r.name}
              type="number"
              inputMode="numeric"
              min={0}
              max={10}
              step={1}
              defaultValue={r.weight}
              className={inputClass}
            />
          </label>
        ))}
      </div>
      <SubmitButton pendingText="…">変更</SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}
