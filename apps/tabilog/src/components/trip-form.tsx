import { useForm } from "@void/react";
import type { TripView } from "@/lib/trip-view";
import {
  CURRENCY_OPTIONS,
  DEFAULT_CURRENCY,
  MAX_TRIP_CURRENCIES,
} from "@/lib/money";
import { MAX_TRIP_AREAS } from "@/lib/trip-areas";
import { useHydrated } from "@/lib/use-hydrated";
import { ErrorMessage, Field, inputClass, SubmitButton } from "./ui";

/** 円は主通貨として常に使えるので、選択肢からは外す */
const LOCAL_CURRENCY_OPTIONS = CURRENCY_OPTIONS.filter(
  (c) => c.code !== DEFAULT_CURRENCY,
);

/**
 * 保存したら、アクション（trips/new.server.ts / trips/[id]/edit.server.ts）が旅行ページへ進める。
 * 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す（throwOnError: false）。
 * 通貨とエリアは行が増減するので、配列のまま useForm の状態で持つ。
 */
const options = { throwOnError: false } as const;

type FormValues = {
  name: string;
  startDate: string;
  endDate: string;
  note: string;
  currencies: { code: string; rate: string }[];
  areas: string[];
};

/** 新規と編集は同じ入力の形なので、どちらの useForm の戻り値も受けられる */
type FormModel = ReturnType<typeof useForm<"/trips/new">>;

function initialValues(trip?: TripView): FormValues {
  return {
    name: trip?.name ?? "",
    startDate: trip?.startDate ?? "",
    endDate: trip?.endDate ?? "",
    note: trip?.note ?? "",
    currencies: (trip?.currencies ?? []).map((c) => ({
      code: c.code,
      rate: String(c.rateToJpy),
    })),
    areas: (trip?.areas ?? []).map((a) => a.name),
  };
}

/** 旅行の入力欄。trip があれば編集、無ければ新規 */
export function TripForm({ trip }: { trip?: TripView }) {
  return trip ? <EditTripForm trip={trip} /> : <NewTripForm />;
}

function NewTripForm() {
  const form = useForm("/trips/new", initialValues(), options);
  return <TripFormView form={form} submitLabel="旅行をつくる" />;
}

function EditTripForm({ trip }: { trip: TripView }) {
  const form = useForm("/trips/[id]/edit?save", initialValues(trip), {
    ...options,
    params: { id: String(trip.id) },
  });
  return <TripFormView form={form} submitLabel="更新する" />;
}

function TripFormView({
  form,
  submitLabel,
}: {
  form: FormModel;
  submitLabel: string;
}) {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const { data, setData } = form;
  const rows = data.currencies;
  const areas = data.areas;

  // 同じ通貨を 2 度選べないよう、他の行で使っている通貨は選択肢から外す
  const usedCodes = new Set(rows.map((r) => r.code).filter((c) => c !== ""));
  const addRow = () => setData("currencies", [...rows, { code: "", rate: "" }]);
  const removeRow = (index: number) =>
    setData(
      "currencies",
      rows.filter((_, i) => i !== index),
    );
  const updateRow = (
    index: number,
    patch: Partial<{ code: string; rate: string }>,
  ) =>
    setData(
      "currencies",
      rows.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    );

  const addArea = () => setData("areas", [...areas, ""]);
  const removeArea = (index: number) =>
    setData(
      "areas",
      areas.filter((_, i) => i !== index),
    );
  const updateArea = (index: number, name: string) =>
    setData(
      "areas",
      areas.map((a, i) => (i === index ? name : a)),
    );

  return (
    <form action={form.post} className="space-y-4">
      {form.error && <ErrorMessage message={form.error.message} />}

      <Field label="旅行名">
        <input
          name="name"
          value={data.name}
          onChange={(e) => setData("name", e.target.value)}
          required
          maxLength={100}
          className={inputClass}
          placeholder="台湾旅行 2026"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="開始日">
          <input
            type="date"
            name="startDate"
            value={data.startDate}
            onChange={(e) => setData("startDate", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="終了日">
          <input
            type="date"
            name="endDate"
            value={data.endDate}
            onChange={(e) => setData("endDate", e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          現地通貨
        </legend>
        <p className="text-xs text-zinc-500">
          日本円はいつでも使えます。現地で使う通貨と、その 1
          単位が何円かを登録してください（複数可）
        </p>

        {rows.map((row, index) => (
          <div key={index} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <select
                value={row.code}
                onChange={(e) => updateRow(index, { code: e.target.value })}
                aria-label="通貨"
                className={inputClass}
              >
                <option value="">選択してください</option>
                {LOCAL_CURRENCY_OPTIONS.filter(
                  (c) => c.code === row.code || !usedCodes.has(c.code),
                ).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-32 shrink-0">
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                value={row.rate}
                onChange={(e) => updateRow(index, { rate: e.target.value })}
                aria-label={
                  row.code ? `1 ${row.code} あたりの円` : "1 単位あたりの円"
                }
                placeholder="4.7"
                className={inputClass}
              />
            </div>
            <button
              type="button"
              onClick={() => removeRow(index)}
              aria-label="この通貨を削除"
              className="shrink-0 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              削除
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={addRow}
          disabled={rows.length >= MAX_TRIP_CURRENCIES}
          className="rounded-md border border-dashed border-zinc-400 px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          ＋ 通貨を追加
        </button>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          エリア
        </legend>
        <p className="text-xs text-zinc-500">
          訪れる場所を登録しておくと、記録をエリアごとに絞り込めます（例:
          ミラノ、ピサ、ローマ）
        </p>

        {areas.map((name, index) => (
          <div key={index} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <input
                value={name}
                onChange={(e) => updateArea(index, e.target.value)}
                maxLength={50}
                aria-label="エリア名"
                placeholder="ミラノ"
                className={inputClass}
              />
            </div>
            <button
              type="button"
              onClick={() => removeArea(index)}
              aria-label="このエリアを削除"
              className="shrink-0 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              削除
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={addArea}
          disabled={areas.length >= MAX_TRIP_AREAS}
          className="rounded-md border border-dashed border-zinc-400 px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          ＋ エリアを追加
        </button>
        {/* 消したエリアを指していた記録は「エリアなし」になるだけで、消えはしない */}
        <p className="text-xs text-zinc-500">
          エリアを消しても、その記録は残ります
        </p>
      </fieldset>

      <Field label="メモ">
        <textarea
          name="note"
          value={data.note}
          onChange={(e) => setData("note", e.target.value)}
          rows={3}
          maxLength={1000}
          className={inputClass}
        />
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
