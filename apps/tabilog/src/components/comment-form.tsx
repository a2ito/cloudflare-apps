import { useForm } from "@void/react";
import { useHydrated } from "@/lib/use-hydrated";
import { ErrorMessage, inputClass, SubmitButton } from "./ui";

/**
 * コメントの入力欄。投稿できたら入力欄を空に戻し（resetOnSuccess）、Void が loader を読み直して一覧に出す。
 * 入力の誤り（422）やログイン切れは form.error に出す（throwOnError: false）。
 */
export function CommentForm({
  tripId,
  entryId,
  parentId,
  placeholder = "コメントを書く…",
  autoFocus = false,
}: {
  tripId: number;
  entryId: number;
  parentId?: number;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const form = useForm(
    "/trips/[id]/entries/[entryId]?comment",
    { body: "", parentId: parentId ?? null },
    {
      throwOnError: false,
      resetOnSuccess: true,
      params: { id: String(tripId), entryId: String(entryId) },
    },
  );
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();

  return (
    <form action={form.post} className="space-y-2">
      {form.error && <ErrorMessage message={form.error.message} />}
      {form.recentlySuccessful && (
        <p
          role="status"
          className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-700 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-300"
        >
          コメントを投稿しました
        </p>
      )}
      <textarea
        name="body"
        value={form.data.body}
        onChange={(e) => form.setData("body", e.target.value)}
        rows={parentId ? 2 : 3}
        required
        maxLength={2000}
        autoFocus={autoFocus}
        className={inputClass}
        placeholder={placeholder}
      />
      <SubmitButton
        pending={form.pending}
        disabled={!hydrated}
        pendingText="投稿中…"
      >
        {parentId ? "返信する" : "コメントする"}
      </SubmitButton>
    </form>
  );
}
