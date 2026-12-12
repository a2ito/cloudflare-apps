import { useForm } from "@void/react";
import type { ChangeEvent } from "react";
import {
  CATEGORY_DEFS,
  categoryDef,
  SPECIFIC_FIELDS,
  type SpecificField,
} from "@/lib/categories";
import { MIN_YEAR } from "@/lib/datetime";
import { type DrinkFormValues, initialDrinkForm } from "@/lib/drink-form";
import type { DrinkView } from "@/lib/drink-view";
import { MAX_INGREDIENTS } from "@/lib/ingredients";
import { currencyLabel, CURRENCY_OPTIONS } from "@/lib/money";
import { RATING_AXES, RATING_CHOICES, ratingFieldName } from "@/lib/ratings";
import { SHOP_URL_EXAMPLE } from "@/lib/shop-url";
import { useHydrated } from "@/lib/use-hydrated";
import { PhotoInput } from "./photo-input";
import { ErrorMessage, Field, inputClass, SubmitButton } from "./ui";

/**
 * 保存したら、アクション（drinks/new.server.ts / drinks/[id]/edit.server.ts）が詳細画面へ進める。
 * 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す（throwOnError: false）。
 * 欄はすべて useForm の状態で持つ。写真は File の配列で、写真があるときだけ multipart で送られる。
 */
const options = { throwOnError: false } as const;

/** 新規と編集は同じ入力の形なので、どちらの useForm の戻り値も受けられる */
type FormModel = ReturnType<typeof useForm<"/drinks/new">>;

/** 記録の入力欄。drink があれば編集、無ければ新規 */
export function DrinkForm({
  drink,
  todayStr,
}: {
  drink?: DrinkView;
  /** 「今日」は loader で決めて渡す（SSR とハイドレーションでずれないように） */
  todayStr: string;
}) {
  return drink ? (
    <EditDrinkForm drink={drink} todayStr={todayStr} />
  ) : (
    <NewDrinkForm todayStr={todayStr} />
  );
}

function NewDrinkForm({ todayStr }: { todayStr: string }) {
  const form = useForm(
    "/drinks/new",
    initialDrinkForm(undefined, todayStr),
    options,
  );
  return (
    <DrinkFormView form={form} todayStr={todayStr} submitLabel="記録する" />
  );
}

function EditDrinkForm({
  drink,
  todayStr,
}: {
  drink: DrinkView;
  todayStr: string;
}) {
  const form = useForm("/drinks/[id]/edit", initialDrinkForm(drink, todayStr), {
    ...options,
    params: { id: String(drink.id) },
  });
  return (
    <DrinkFormView form={form} todayStr={todayStr} submitLabel="更新する" />
  );
}

/** 種類ごとの項目の入力欄。数値・選択・自由入力を定義から出し分ける */
function SpecificInput({
  field,
  value,
  onChange,
}: {
  field: SpecificField;
  value: string;
  onChange: (value: string) => void;
}) {
  const def = SPECIFIC_FIELDS[field];
  const label = def.unit ? `${def.label}（${def.unit}）` : def.label;

  if (def.kind === "choice") {
    return (
      <Field label={label}>
        <select
          name={field}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        >
          <option value="">未入力</option>
          {def.choices.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>
    );
  }

  if (def.kind === "text") {
    return (
      <Field label={label}>
        <input
          name={field}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={100}
          className={inputClass}
          placeholder={def.placeholder}
        />
      </Field>
    );
  }

  return (
    <Field label={label}>
      <input
        name={field}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={def.kind === "integer" ? "numeric" : "decimal"}
        className={inputClass}
        placeholder={def.placeholder}
      />
    </Field>
  );
}

/** 文字列で持つ欄の名前（写真以外のすべて） */
type TextField = Exclude<keyof DrinkFormValues, "photos">;

function DrinkFormView({
  form,
  todayStr,
  submitLabel,
}: {
  form: FormModel;
  todayStr: string;
  submitLabel: string;
}) {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const { data, setData } = form;
  // 選んだ種類で、造り手の呼び方・材料の呼び方・固有の入力欄が変わる
  const def = categoryDef(data.category);

  /** 欄を useForm の状態に結びつける */
  const bind = (name: TextField) => ({
    name,
    value: data[name],
    onChange: (
      e: ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) => setData(name, e.target.value),
  });

  return (
    <form action={form.post} className="space-y-4">
      {form.error && <ErrorMessage message={form.error.message} />}

      <Field label="種類">
        <select {...bind("category")} className={inputClass}>
          {CATEGORY_DEFS.map((c) => (
            <option key={c.key} value={c.key}>
              {c.emoji} {c.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="銘柄">
        <input
          {...bind("name")}
          required
          maxLength={200}
          className={inputClass}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={def.makerLabel}>
          <input {...bind("maker")} maxLength={200} className={inputClass} />
        </Field>
        <Field
          label="分類"
          hint={
            def.styles.length > 0 ? "候補から選ぶか、自由に書けます" : undefined
          }
        >
          <input
            {...bind("style")}
            maxLength={100}
            list={`style-candidates-${data.category}`}
            className={inputClass}
            placeholder={def.styles[0]?.name ?? ""}
          />
          {/* 候補には説明も添える（title はブラウザがツールチップで見せる） */}
          <datalist id={`style-candidates-${data.category}`}>
            {def.styles.map((s) => (
              <option key={s.name} value={s.name} label={s.note} />
            ))}
          </datalist>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* 年が意味を持つ種類（ワイン・ウイスキー）でだけ出す */}
        {def.yearLabel && (
          <Field label={def.yearLabel} hint="年表記が無ければ空欄">
            <input
              type="number"
              {...bind("year")}
              min={MIN_YEAR}
              max={Number(todayStr.slice(0, 4))}
              inputMode="numeric"
              className={inputClass}
            />
          </Field>
        )}
        <Field label="度数（%）">
          <input
            {...bind("abv")}
            inputMode="decimal"
            className={inputClass}
            placeholder="13.5"
          />
        </Field>
      </div>

      <Field
        label={def.ingredientLabel}
        hint={`カンマ区切りで ${MAX_INGREDIENTS} 個まで。書いた順に並びます（迷ったらガイドを見る）`}
      >
        <input
          {...bind("ingredients")}
          maxLength={600}
          list={`ingredient-candidates-${data.category}`}
          className={inputClass}
          placeholder={def.ingredients
            .slice(0, 2)
            .map((i) => i.name)
            .join(", ")}
        />
        <datalist id={`ingredient-candidates-${data.category}`}>
          {def.ingredients.map((i) => (
            <option key={i.name} value={i.name} label={i.note} />
          ))}
        </datalist>
      </Field>

      {/* 種類ごとの項目。選んだ種類のものだけ出し、サーバもその種類の項目だけを受け取る */}
      {def.fields.length > 0 && (
        <fieldset className="space-y-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <legend className="px-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {def.label}の項目
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {def.fields.map((field) => (
              <SpecificInput
                key={field}
                field={field}
                value={data[field]}
                onChange={(value) => setData(field, value)}
              />
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="国">
          <input {...bind("country")} maxLength={100} className={inputClass} />
        </Field>
        <Field label="産地">
          <input {...bind("region")} maxLength={100} className={inputClass} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="価格" hint="空欄でも保存できます">
          <div className="flex gap-2">
            {/* inputClass の w-full と衝突しないよう、幅の指定は外側の要素に持たせる */}
            <input
              {...bind("price")}
              inputMode="decimal"
              className={`${inputClass} min-w-0 flex-1`}
              placeholder="3200"
            />
            <div className="w-28 shrink-0">
              <select
                {...bind("priceCurrency")}
                aria-label="価格の通貨"
                className={inputClass}
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option
                    key={c.code}
                    value={c.code}
                    title={currencyLabel(c.code)}
                  >
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Field>
        <Field label="飲んだ日" hint="まだ開けていなければ空欄">
          <input
            type="date"
            {...bind("drunkAt")}
            max={todayStr}
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="購入場所">
        <input {...bind("shop")} maxLength={200} className={inputClass} />
      </Field>

      <Field label="店の URL" hint="通販や造り手のページ（https のみ）">
        <input
          type="url"
          {...bind("shopUrl")}
          maxLength={2000}
          inputMode="url"
          className={inputClass}
          placeholder={SHOP_URL_EXAMPLE}
        />
      </Field>

      <fieldset className="space-y-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <legend className="px-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
          評価
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {RATING_AXES.map((axis) => (
            <Field key={axis.key} label={axis.label} hint={axis.hint}>
              <select
                {...bind(ratingFieldName(axis.key))}
                className={inputClass}
              >
                {RATING_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
          ))}
        </div>
      </fieldset>

      <Field label="感想">
        <textarea
          {...bind("note")}
          rows={4}
          maxLength={2000}
          className={inputClass}
          placeholder="開けたては固いが、30 分で果実味が開く"
        />
      </Field>

      <Field label="写真" hint="ラベルを残しておくと、あとで探しやすくなります">
        <PhotoInput onChange={(files) => setData("photos", files)} />
      </Field>

      <SubmitButton
        pending={form.pending}
        disabled={!hydrated}
        pendingText="保存中…"
      >
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
