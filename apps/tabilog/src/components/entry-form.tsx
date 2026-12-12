import { useForm } from "@void/react";
import { currencyChoices, initialEntryForm } from "@/lib/entry-form";
import { ENTRY_KIND_OPTIONS } from "@/lib/entry-kinds";
import { MAP_URL_EXAMPLE } from "@/lib/map-url";
import { currencyLabel } from "@/lib/money";
import type { EntryView, TripView } from "@/lib/trip-view";
import { useHydrated } from "@/lib/use-hydrated";
import { PhotoInput } from "./photo-input";
import { ErrorMessage, Field, inputClass, SubmitButton } from "./ui";

/**
 * 保存したら、アクション（entries/new.server.ts / entries/[entryId]/edit.server.ts）が記録の画面へ進める。
 * 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す（throwOnError: false）。
 * 欄はすべて useForm の状態で持つ。写真は File の配列で、写真があるときだけ multipart で送られる。
 */
const options = { throwOnError: false } as const;

/** 新規と編集は同じ入力の形なので、どちらの useForm の戻り値も受けられる */
type FormModel = ReturnType<typeof useForm<"/trips/[id]/entries/new">>;

/** 記録の入力欄。entry があれば編集、無ければ新規 */
export function EntryForm({
  trip,
  entry,
  nowStr,
}: {
  trip: TripView;
  entry?: EntryView;
  /** 「いま」は loader で決めて渡す（SSR とハイドレーションでずれないように） */
  nowStr: string;
}) {
  return entry ? (
    <EditEntryForm trip={trip} entry={entry} nowStr={nowStr} />
  ) : (
    <NewEntryForm trip={trip} nowStr={nowStr} />
  );
}

function NewEntryForm({ trip, nowStr }: { trip: TripView; nowStr: string }) {
  const form = useForm(
    "/trips/[id]/entries/new",
    initialEntryForm(trip, undefined, nowStr),
    { ...options, params: { id: String(trip.id) } },
  );
  return <EntryFormView form={form} trip={trip} submitLabel="記録する" />;
}

function EditEntryForm({
  trip,
  entry,
  nowStr,
}: {
  trip: TripView;
  entry: EntryView;
  nowStr: string;
}) {
  const form = useForm(
    "/trips/[id]/entries/[entryId]/edit?save",
    initialEntryForm(trip, entry, nowStr),
    {
      ...options,
      params: { id: String(trip.id), entryId: String(entry.id) },
    },
  );
  return <EntryFormView form={form} trip={trip} submitLabel="更新する" />;
}

function EntryFormView({
  form,
  trip,
  submitLabel,
}: {
  form: FormModel;
  trip: TripView;
  submitLabel: string;
}) {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const { data, setData } = form;
  // 円はどの旅行でも使えるので、旅行に登録された現地通貨と並べて選ばせる
  const choices = currencyChoices(trip);
  // 選択肢が 1 つ（＝円だけの旅行）なら選ばせる意味がない
  const canChooseCurrency = choices.length > 1;

  return (
    <form action={form.post} className="space-y-4">
      {form.error && <ErrorMessage message={form.error.message} />}

      <Field label="種別">
        <select
          name="kind"
          value={data.kind}
          onChange={(e) => setData("kind", e.target.value)}
          className={inputClass}
        >
          {ENTRY_KIND_OPTIONS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="何を？">
        <input
          name="title"
          value={data.title}
          onChange={(e) => setData("title", e.target.value)}
          required
          maxLength={200}
          className={inputClass}
          placeholder="小籠包"
        />
      </Field>

      {trip.areas.length > 0 && (
        <Field label="エリア" hint="旅行に登録した場所から選びます">
          <select
            name="areaId"
            value={data.areaId}
            onChange={(e) => setData("areaId", e.target.value)}
            className={inputClass}
          >
            <option value="0">指定しない</option>
            {trip.areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label="どこで？">
        <input
          name="place"
          value={data.place}
          onChange={(e) => setData("place", e.target.value)}
          maxLength={200}
          className={inputClass}
          placeholder="鼎泰豐 本店"
        />
      </Field>

      <Field
        label="地図"
        hint="Google マップの共有 URL を貼ると、記録から地図を開けます"
      >
        <input
          type="url"
          name="mapUrl"
          value={data.mapUrl}
          onChange={(e) => setData("mapUrl", e.target.value)}
          maxLength={2000}
          inputMode="url"
          className={inputClass}
          placeholder={MAP_URL_EXAMPLE}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="いくら？" hint="空欄でも保存できます">
          <div className="flex gap-2">
            {/* inputClass の w-full と衝突しないよう、幅の指定は外側の要素に持たせる */}
            <input
              name="amount"
              inputMode="decimal"
              value={data.amount}
              onChange={(e) => setData("amount", e.target.value)}
              className={`${inputClass} min-w-0 flex-1`}
              placeholder="200"
            />
            {canChooseCurrency && (
              <div className="w-28 shrink-0">
                <select
                  name="amountCurrency"
                  value={data.amountCurrency}
                  onChange={(e) => setData("amountCurrency", e.target.value)}
                  aria-label="金額の通貨"
                  className={inputClass}
                >
                  {choices.map((code) => (
                    <option key={code} value={code} title={currencyLabel(code)}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </Field>
        <Field label="日時">
          <input
            type="datetime-local"
            name="happenedAt"
            value={data.happenedAt}
            onChange={(e) => setData("happenedAt", e.target.value)}
            required
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="評価" hint="美味しかった・よかった度合い">
        <select
          name="rating"
          value={data.rating}
          onChange={(e) => setData("rating", e.target.value)}
          className={inputClass}
        >
          <option value="0">未評価</option>
          <option value="5">★★★★★ 最高</option>
          <option value="4">★★★★ よかった</option>
          <option value="3">★★★ ふつう</option>
          <option value="2">★★ いまいち</option>
          <option value="1">★ 微妙</option>
        </select>
      </Field>

      <Field label="感想">
        <textarea
          name="note"
          value={data.note}
          onChange={(e) => setData("note", e.target.value)}
          rows={4}
          maxLength={2000}
          className={inputClass}
          placeholder="皮が薄くて熱々。並ぶ価値あり"
        />
      </Field>

      <Field label="写真">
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
