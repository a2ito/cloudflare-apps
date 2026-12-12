import { Link } from "@void/react";
import { Practice } from "@/components/practice";
import type { Props } from "./practice.server";

export default function PracticePage({ deck, questions }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <h1 className="text-sm text-zinc-500">{deck ? deck.name : "全セット"}</h1>
      {questions.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">
          練習する文がありません。
          <Link
            href={deck ? `/decks/${deck.id}` : "/"}
            className="ml-1 text-indigo-600 hover:underline"
          >
            文を登録する
          </Link>
        </p>
      ) : (
        <Practice key={deck?.id ?? "all"} questions={questions} />
      )}
    </main>
  );
}
