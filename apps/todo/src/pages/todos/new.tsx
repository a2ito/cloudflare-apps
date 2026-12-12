import { Link } from "@void/react";
import { NewTodoForm } from "@/components/todo-form";
import type { Props } from "./new.server";

export default function NewTodoPage({ todayStr, githubSuggestions }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <Link href="/" className="-ml-2 px-2 py-1 text-zinc-500">
          ← 一覧
        </Link>
        <h1 className="text-lg font-bold">todo を追加</h1>
      </div>
      <NewTodoForm todayStr={todayStr} githubSuggestions={githubSuggestions} />
    </main>
  );
}
