import { action, Link } from "@void/react";
import { useState } from "react";
import {
  DueBadge,
  ErrorMessage,
  PriorityBadge,
  runAction,
  Spinner,
  StatusBadge,
} from "@/components/ui";
import {
  LIST_FILTER_LABELS,
  LIST_FILTERS,
  type ListFilter,
} from "@/lib/todo-fields";
import type { TodoListItem } from "@/server/views";
import type { Props } from "./index.server";

/** 絞り込みを保ったまま、一部だけ変えた一覧の URL */
function listHref(
  filter: ListFilter,
  github: string | null,
): "/" | `/?${string}` {
  const params = new URLSearchParams();
  if (filter !== "open") params.set("show", filter);
  if (github) params.set("gh", github);
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

const tabClass = (active: boolean) =>
  `flex-1 rounded-md py-2 text-center text-sm font-medium ${
    active
      ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
      : "text-zinc-500"
  }`;

const chipClass = (active: boolean) =>
  `shrink-0 rounded-full border px-3 py-1.5 text-sm ${
    active
      ? "border-teal-600 bg-teal-600 text-white"
      : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
  }`;

export default function Home({
  filter,
  github,
  githubFilters,
  todayStr,
  todos,
}: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 pt-4 pb-28">
      {/* 右下の丸いボタンは、PC では画面の端で目に入らず、スマホではブラウザのツールバーに紛れるので、一覧の上にも置く */}
      <Link
        href="/todos/new"
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-teal-600 font-semibold text-white hover:bg-teal-700"
      >
        ＋ todo を追加
      </Link>

      <nav className="flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
        {LIST_FILTERS.map((f) => (
          <Link
            key={f}
            href={listHref(f, github)}
            className={tabClass(f === filter)}
          >
            {LIST_FILTER_LABELS[f]}
          </Link>
        ))}
      </nav>

      {githubFilters.length > 0 && (
        // 横にスクロールして選ぶ（モバイルで折り返すと一覧が下へ押し出されるため）
        <nav
          aria-label="GitHub で絞り込む"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
        >
          <Link
            href={listHref(filter, null)}
            className={chipClass(github === null)}
          >
            すべて
          </Link>
          {githubFilters.map((label) => (
            <Link
              key={label}
              href={listHref(filter, label)}
              className={chipClass(github === label)}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}

      {todos.length === 0 ? (
        <p className="py-16 text-center text-sm text-zinc-500">
          {filter === "done"
            ? "完了した todo はありません"
            : "todo はありません"}
        </p>
      ) : (
        <ul className="space-y-2">
          {todos.map((todo) => (
            <TodoRow key={todo.id} todo={todo} todayStr={todayStr} />
          ))}
        </ul>
      )}

      <Link
        href="/todos/new"
        aria-label="todo を追加"
        className="fixed right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] flex h-14 w-14 items-center justify-center rounded-full bg-teal-600 text-3xl text-white shadow-lg hover:bg-teal-700"
      >
        ＋
      </Link>
    </main>
  );
}

function TodoRow({ todo, todayStr }: { todo: TodoListItem; todayStr: string }) {
  const done = todo.status === "done";
  return (
    <li className="flex items-start gap-1 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <DoneToggle id={todo.id} title={todo.title} done={done} />
      <Link
        href={`/todos/${todo.id}`}
        className="min-w-0 flex-1 space-y-1.5 py-3 pr-3"
      >
        <p
          className={`line-clamp-2 font-medium break-words ${done ? "text-zinc-400 line-through" : ""}`}
        >
          {todo.title}
        </p>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
          {todo.status === "doing" && <StatusBadge status="doing" />}
          {todo.priority !== "medium" && (
            <PriorityBadge priority={todo.priority} />
          )}
          {todo.dueOn && (
            <DueBadge dueOn={todo.dueOn} todayStr={todayStr} done={done} />
          )}
          {todo.github && <span className="truncate">{todo.github.label}</span>}
          {todo.commentCount > 0 && <span>💬 {todo.commentCount}</span>}
          {todo.attachmentCount > 0 && <span>📎 {todo.attachmentCount}</span>}
        </div>
      </Link>
    </li>
  );
}

/** 行の左の丸。押すと完了にする（完了なら未着手へ戻す） */
function DoneToggle({
  id,
  title,
  done,
}: {
  id: number;
  title: string;
  done: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    setPending(true);
    setError(null);
    setError(
      await runAction(() =>
        action("/?status", { data: { id, status: done ? "todo" : "done" } }),
      ),
    );
    setPending(false);
  };

  return (
    <div className="shrink-0">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={pending}
        aria-label={done ? `${title} を未完了に戻す` : `${title} を完了にする`}
        aria-pressed={done}
        // 指で押しやすいよう、見た目の丸より広く押せる範囲を取る
        className="flex h-12 w-12 items-center justify-center"
      >
        {pending ? (
          <Spinner className="text-teal-600" />
        ) : (
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-sm ${
              done
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-zinc-400 dark:border-zinc-500"
            }`}
          >
            {done ? "✓" : ""}
          </span>
        )}
      </button>
      {error && (
        <div className="fixed inset-x-4 bottom-24 z-10">
          <ErrorMessage message={error} />
        </div>
      )}
    </div>
  );
}
