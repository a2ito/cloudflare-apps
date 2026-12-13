import { useForm } from "@void/react";
import { useId, useState } from "react";
import { shiftDate } from "@/lib/date";
import {
  MAX_BODY_LENGTH,
  MAX_TITLE_LENGTH,
  PRIORITIES,
  PRIORITY_LABELS,
} from "@/lib/todo-fields";
import { useHydrated } from "@/lib/use-hydrated";
import type { TodoFormValues } from "@/server/views";
import { FilePicker } from "./file-picker";
import { ErrorMessage, inputClass, Spinner } from "./ui";

/**
 * 保存したら、アクション（todos/new.server.ts / todos/[id]/edit.server.ts）が詳細画面へ進める。
 * 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す（throwOnError: false）。
 * 添付は File の配列で持ち、添付があるときだけ multipart で送られる。
 */
const options = { throwOnError: false } as const;

const EMPTY: TodoFormValues = {
  title: "",
  body: "",
  priority: "medium",
  dueOn: "",
  github: "",
};

/** 新規と編集は同じ入力の形（todoFormShape）なので、どちらの useForm の戻り値も受けられる */
type FormModel = ReturnType<typeof useForm<"/todos/new">>;

/** useForm の files は型が unknown なので、File の配列として読み直す */
const filesOf = (value: unknown): File[] =>
  Array.isArray(value) ? value.filter((v): v is File => v instanceof File) : [];

export function NewTodoForm({
  todayStr,
  githubSuggestions,
}: {
  todayStr: string;
  githubSuggestions: string[];
}) {
  const form = useForm(
    "/todos/new",
    { ...EMPTY, files: [] as File[] },
    options,
  );
  return (
    <TodoFormView
      form={form}
      todayStr={todayStr}
      githubSuggestions={githubSuggestions}
      submitLabel="追加する"
      withFiles
    />
  );
}

export function EditTodoForm({
  id,
  values,
  todayStr,
  githubSuggestions,
}: {
  id: number;
  values: TodoFormValues;
  todayStr: string;
  githubSuggestions: string[];
}) {
  const form = useForm("/todos/[id]/edit", values, {
    ...options,
    params: { id: String(id) },
  });
  return (
    <TodoFormView
      form={form}
      todayStr={todayStr}
      githubSuggestions={githubSuggestions}
      submitLabel="保存する"
    />
  );
}

const labelClass = "block text-sm font-medium text-zinc-600 dark:text-zinc-300";
const quickClass =
  "rounded-full border border-zinc-300 px-3 py-1 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-300";

function TodoFormView({
  form,
  todayStr,
  githubSuggestions,
  submitLabel,
  withFiles = false,
}: {
  form: FormModel;
  todayStr: string;
  githubSuggestions: string[];
  submitLabel: string;
  withFiles?: boolean;
}) {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const ids = {
    title: useId(),
    due: useId(),
    github: useId(),
    body: useId(),
    list: useId(),
  };
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const { data } = form;

  return (
    <form action={form.post} className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor={ids.title} className={labelClass}>
          タイトル
        </label>
        <input
          id={ids.title}
          value={data.title}
          onChange={(e) => form.setData("title", e.target.value)}
          required
          maxLength={MAX_TITLE_LENGTH}
          enterKeyHint="done"
          placeholder="やること"
          className={inputClass}
        />
      </div>

      <fieldset className="space-y-1.5">
        <legend className={labelClass}>優先度</legend>
        <div className="flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
          {PRIORITIES.map((p) => (
            <label
              key={p}
              className={`flex-1 cursor-pointer rounded-md py-2 text-center text-sm font-medium ${
                data.priority === p
                  ? "bg-white shadow-sm dark:bg-zinc-800"
                  : "text-zinc-500"
              }`}
            >
              <input
                type="radio"
                name="priority"
                value={p}
                checked={data.priority === p}
                onChange={() => form.setData("priority", p)}
                className="sr-only"
              />
              {PRIORITY_LABELS[p]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor={ids.due} className={labelClass}>
          締切
        </label>
        <input
          id={ids.due}
          type="date"
          value={data.dueOn}
          onChange={(e) => form.setData("dueOn", e.target.value)}
          // PC の Chrome は右端のアイコンを押したときしかカレンダーを開かないので、欄のどこを押しても開く
          onClick={(e) => openDatePicker(e.currentTarget)}
          className={`${inputClass} cursor-pointer`}
        />
        {/* よく使う締切は 1 回で入れられるようにする（モバイルの日付選びは手数が多いため） */}
        <div className="flex flex-wrap gap-2">
          {[
            ["今日", 0],
            ["明日", 1],
            ["1 週間後", 7],
          ].map(([label, days]) => (
            <button
              key={label}
              type="button"
              className={quickClass}
              onClick={() =>
                form.setData("dueOn", shiftDate(todayStr, Number(days)))
              }
            >
              {label}
            </button>
          ))}
          {data.dueOn !== "" && (
            <button
              type="button"
              className={quickClass}
              onClick={() => form.setData("dueOn", "")}
            >
              締切なし
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={ids.github} className={labelClass}>
          GitHub（組織 または 組織/リポジトリ）
        </label>
        <input
          id={ids.github}
          value={data.github}
          onChange={(e) => form.setData("github", e.target.value)}
          list={ids.list}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="例: my-org/my-repo（URL を貼っても可）"
          className={inputClass}
        />
        <datalist id={ids.list}>
          {githubSuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={ids.body} className={labelClass}>
          内容
        </label>
        <textarea
          id={ids.body}
          value={data.body}
          onChange={(e) => form.setData("body", e.target.value)}
          maxLength={MAX_BODY_LENGTH}
          rows={6}
          placeholder="メモ・手順・リンクなど"
          className={`${inputClass} resize-y`}
        />
      </div>

      {withFiles && (
        <div className="space-y-1.5">
          <span className={labelClass}>添付</span>
          <FilePicker
            files={filesOf(data.files)}
            onChange={(files) => form.setData("files", files)}
            onReject={setFileNotice}
          />
          {fileNotice && <ErrorMessage message={fileNotice} />}
        </div>
      )}

      {form.error && <ErrorMessage message={form.error.message} />}

      <button
        type="submit"
        disabled={!hydrated || form.pending}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-teal-600 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
      >
        {form.pending && <Spinner />}
        {submitLabel}
      </button>
    </form>
  );
}

/** カレンダーを開く。showPicker の無い古いブラウザや、開けない状況（iframe の中など）では何もしない（標準の動きに任せる） */
function openDatePicker(input: HTMLInputElement): void {
  if (typeof input.showPicker !== "function") return;
  try {
    input.showPicker();
  } catch {
    // 開けなくても入力はできるので、握りつぶしてよい
  }
}
