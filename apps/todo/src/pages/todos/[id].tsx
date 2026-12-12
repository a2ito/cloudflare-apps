import { action, Link, useForm } from "@void/react";
import { useState } from "react";
import { FilePicker } from "@/components/file-picker";
import { LinkedText } from "@/components/linked-text";
import {
  ActionButton,
  DueBadge,
  ErrorMessage,
  inputClass,
  PriorityBadge,
  runAction,
  Spinner,
} from "@/components/ui";
import { formatBytes } from "@/lib/attachment-limits";
import {
  MAX_COMMENT_LENGTH,
  type Status,
  STATUSES,
  STATUS_LABELS,
} from "@/lib/todo-fields";
import { useHydrated } from "@/lib/use-hydrated";
import type { AttachmentView } from "@/server/views";
import type { Props } from "./[id].server";

const sectionTitle = "text-sm font-semibold text-zinc-500";

export default function TodoPage({
  todo,
  comments,
  attachments,
  todayStr,
}: Props) {
  const params = { id: String(todo.id) };
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <Link href="/" className="-ml-2 px-2 py-1 text-zinc-500">
          ← 一覧
        </Link>
        <Link
          href={`/todos/${todo.id}/edit`}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
        >
          編集
        </Link>
      </div>

      <section className="space-y-3">
        <h1 className="text-xl font-bold break-words">{todo.title}</h1>
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority={todo.priority} />
          {todo.dueOn && (
            <DueBadge
              dueOn={todo.dueOn}
              todayStr={todayStr}
              done={todo.status === "done"}
            />
          )}
          {todo.github && (
            <a
              href={todo.github.url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center rounded bg-zinc-900 px-1.5 py-0.5 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
            >
              {todo.github.label} ↗
            </a>
          )}
        </div>
        <StatusSwitch id={todo.id} status={todo.status} />
        {todo.body !== "" && (
          <p className="rounded-lg bg-white p-3 leading-relaxed whitespace-pre-wrap break-words dark:bg-zinc-950">
            <LinkedText text={todo.body} />
          </p>
        )}
        <p className="text-xs text-zinc-500">
          作成 {todo.createdAt}・更新 {todo.updatedAt}
          {todo.completedAt && `・完了 ${todo.completedAt}`}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className={sectionTitle}>添付（{attachments.length}）</h2>
        {attachments.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {attachments.map((a) => (
              <AttachmentItem key={a.id} todoId={todo.id} attachment={a} />
            ))}
          </ul>
        )}
        <AttachmentUpload todoId={todo.id} />
      </section>

      <section className="space-y-3">
        <h2 className={sectionTitle}>コメント（{comments.length}）</h2>
        {comments.length > 0 && (
          <ul className="space-y-2">
            {comments.map((comment) => (
              <li
                key={comment.id}
                className="space-y-1 rounded-lg bg-white p-3 dark:bg-zinc-950"
              >
                <p className="whitespace-pre-wrap break-words">
                  <LinkedText text={comment.body} />
                </p>
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>{comment.createdAt}</span>
                  <InlineDelete
                    label="コメントを削除"
                    confirmMessage="このコメントを削除しますか？"
                    run={() =>
                      action("/todos/[id]?deleteComment", {
                        params,
                        data: { id: comment.id },
                      })
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        <CommentForm todoId={todo.id} />
      </section>

      <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <ActionButton
          variant="danger"
          confirmMessage="この todo を削除しますか？コメントと添付も消えます"
          run={() => action("/todos/[id]?delete", { params })}
        >
          この todo を削除する
        </ActionButton>
      </section>
    </main>
  );
}

/** 状態の切り替え。押したらすぐ保存する */
function StatusSwitch({ id, status }: { id: number; status: Status }) {
  const [pending, setPending] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);

  const change = async (next: Status) => {
    if (next === status) return;
    setPending(next);
    setError(null);
    setError(
      await runAction(() =>
        action("/todos/[id]?status", {
          params: { id: String(id) },
          data: { status: next },
        }),
      ),
    );
    setPending(null);
  };

  return (
    <div className="space-y-1">
      <div
        role="group"
        aria-label="状態"
        className="flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900"
      >
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === status}
            disabled={pending !== null}
            onClick={() => void change(s)}
            className={`flex min-h-10 flex-1 items-center justify-center gap-1 rounded-md text-sm font-medium ${
              s === status
                ? s === "done"
                  ? "bg-teal-600 text-white"
                  : "bg-white shadow-sm dark:bg-zinc-800"
                : "text-zinc-500"
            }`}
          >
            {pending === s && <Spinner />}
            {STATUS_LABELS[s]}
          </button>
        ))}
      </div>
      {error && <ErrorMessage message={error} />}
    </div>
  );
}

function AttachmentItem({
  todoId,
  attachment,
}: {
  todoId: number;
  attachment: AttachmentView;
}) {
  return (
    <li className="space-y-1">
      <a
        href={attachment.url}
        target="_blank"
        rel="noreferrer"
        className="block aspect-square overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
      >
        {attachment.isImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- 認証付きの API から返す画像で、next/image の最適化は通せない
          <img
            src={attachment.url}
            alt={attachment.fileName}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center text-xs text-zinc-600 dark:text-zinc-300">
            <span className="text-2xl">📄</span>
            <span className="line-clamp-3 break-all">
              {attachment.fileName}
            </span>
          </span>
        )}
      </a>
      <div className="flex items-center justify-between gap-1 text-xs text-zinc-500">
        <span>{formatBytes(attachment.size)}</span>
        <InlineDelete
          label={`${attachment.fileName} を削除`}
          confirmMessage={`${attachment.fileName} を削除しますか？`}
          run={() =>
            action("/todos/[id]?deleteAttachment", {
              params: { id: String(todoId) },
              data: { id: attachment.id },
            })
          }
        />
      </div>
    </li>
  );
}

/** 小さな削除ボタン。失敗したらボタンの下に理由を出す */
function InlineDelete({
  label,
  confirmMessage,
  run,
}: {
  label: string;
  confirmMessage: string;
  run: Parameters<typeof runAction>[0];
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    if (!window.confirm(confirmMessage)) return;
    setPending(true);
    setError(null);
    setError(await runAction(run));
    setPending(false);
  };
  return (
    <span className="flex flex-col items-end">
      <button
        type="button"
        onClick={() => void remove()}
        disabled={pending}
        aria-label={label}
        className="px-2 py-1 text-zinc-400 hover:text-red-600 disabled:opacity-50"
      >
        {pending ? <Spinner /> : "削除"}
      </button>
      {error && (
        <span role="alert" className="text-red-600">
          {error}
        </span>
      )}
    </span>
  );
}

function AttachmentUpload({ todoId }: { todoId: number }) {
  const hydrated = useHydrated();
  const [notice, setNotice] = useState<string | null>(null);
  const form = useForm(
    "/todos/[id]?attach",
    { files: [] as File[] },
    {
      params: { id: String(todoId) },
      throwOnError: false,
      resetOnSuccess: true,
    },
  );
  const files = Array.isArray(form.data.files)
    ? form.data.files.filter((f): f is File => f instanceof File)
    : [];

  return (
    <form action={form.post} className="space-y-2">
      <FilePicker
        files={files}
        onChange={(f) => form.setData("files", f)}
        onReject={setNotice}
      />
      {notice && <ErrorMessage message={notice} />}
      {form.error && <ErrorMessage message={form.error.message} />}
      {files.length > 0 && (
        <button
          type="submit"
          disabled={!hydrated || form.pending}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-600 font-semibold text-white disabled:opacity-50"
        >
          {form.pending && <Spinner />}
          {files.length} 件を添付する
        </button>
      )}
    </form>
  );
}

function CommentForm({ todoId }: { todoId: number }) {
  const hydrated = useHydrated();
  const form = useForm(
    "/todos/[id]?comment",
    { body: "" },
    {
      params: { id: String(todoId) },
      throwOnError: false,
      resetOnSuccess: true,
    },
  );
  return (
    <form action={form.post} className="space-y-2">
      <textarea
        value={form.data.body}
        onChange={(e) => form.setData("body", e.target.value)}
        required
        maxLength={MAX_COMMENT_LENGTH}
        rows={3}
        aria-label="コメント"
        placeholder="経過やメモを残す"
        className={`${inputClass} resize-y`}
      />
      {form.error && <ErrorMessage message={form.error.message} />}
      <button
        type="submit"
        disabled={!hydrated || form.pending || form.data.body.trim() === ""}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-teal-600 font-semibold text-teal-700 disabled:opacity-50 dark:text-teal-400"
      >
        {form.pending && <Spinner />}
        コメントする
      </button>
    </form>
  );
}
