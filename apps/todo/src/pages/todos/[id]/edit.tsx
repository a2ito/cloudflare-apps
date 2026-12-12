import { Link } from "@void/react";
import { EditTodoForm } from "@/components/todo-form";
import type { Props } from "./edit.server";

export default function EditTodoPage({
  id,
  values,
  todayStr,
  githubSuggestions,
}: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <Link href={`/todos/${id}`} className="-ml-2 px-2 py-1 text-zinc-500">
          ← 戻る
        </Link>
        <h1 className="text-lg font-bold">todo を編集</h1>
      </div>
      <EditTodoForm
        id={id}
        values={values}
        todayStr={todayStr}
        githubSuggestions={githubSuggestions}
      />
    </main>
  );
}
