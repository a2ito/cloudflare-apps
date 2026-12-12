import { useForm } from "@void/react";
import { MAX_BODY_LENGTH } from "@/lib/limits";
import { MAX_PHOTOS_PER_ENTRY } from "@/lib/photo-limits";
import { useHydrated } from "@/lib/use-hydrated";
import { PhotoInput } from "./photo-input";
import { ErrorMessage, Field, inputClass, SubmitButton } from "./ui";

type Initial = { happenedAt: string; body: string };

/**
 * 保存したら、アクション（new.server.ts / [id]/edit.server.ts）が詳細画面へ進める。
 * 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す（throwOnError: false）。
 * 写真は File の配列として持つ。写真があるときだけ multipart で送られる。
 */
const options = { throwOnError: false } as const;

/** 日記を書く */
export function NewEntryForm({ initial }: { initial: Initial }) {
  const form = useForm("/entries/new", { ...initial, photos: [] }, options);
  return <EntryFormView form={form} photoCount={0} submitLabel="記録する" />;
}

/** 日記を直す。写真は足すだけ（消すのは詳細画面） */
export function EditEntryForm({
  entryId,
  initial,
  photoCount,
}: {
  entryId: number;
  initial: Initial;
  photoCount: number;
}) {
  const form = useForm(
    "/entries/[id]/edit",
    { ...initial, photos: [] },
    { ...options, params: { id: String(entryId) } },
  );
  return (
    <EntryFormView form={form} photoCount={photoCount} submitLabel="更新する" />
  );
}

/** 新規と編集は同じ入力の形なので、どちらの useForm の戻り値も受けられる */
type FormModel = ReturnType<typeof useForm<"/entries/new">>;

function EntryFormView({
  form,
  photoCount,
  submitLabel,
}: {
  form: FormModel;
  photoCount: number;
  submitLabel: string;
}) {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();

  return (
    // 写真があるときは useForm が multipart にして送る
    <form action={form.post} className="space-y-4">
      <Field label="日時">
        <input
          type="datetime-local"
          name="happenedAt"
          required
          value={form.data.happenedAt}
          onChange={(e) => form.setData("happenedAt", e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field label="本文">
        <textarea
          name="body"
          rows={10}
          maxLength={MAX_BODY_LENGTH}
          value={form.data.body}
          onChange={(e) => form.setData("body", e.target.value)}
          placeholder="今日あったこと"
          className={`${inputClass} leading-relaxed`}
        />
      </Field>
      <div className="space-y-1">
        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          写真
        </span>
        {photoCount >= MAX_PHOTOS_PER_ENTRY ? (
          <p className="text-xs text-zinc-500">
            写真は 1 件に {MAX_PHOTOS_PER_ENTRY}{" "}
            枚までです。追加するには先に不要な写真を削除してください
          </p>
        ) : (
          <PhotoInput
            existing={photoCount}
            onChange={(files) => form.setData("photos", files)}
          />
        )}
      </div>
      {form.error && <ErrorMessage message={form.error.message} />}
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
