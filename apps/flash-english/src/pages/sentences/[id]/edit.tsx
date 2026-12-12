import { Link } from "@void/react";
import { EditSentenceForm } from "@/components/sentence-forms";
import type { Props } from "./edit.server";

export default function EditSentencePage({ sentence, decks }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div>
        <Link
          href={`/decks/${sentence.deckId}`}
          className="text-sm text-zinc-500 hover:underline"
        >
          ← セットへ戻る
        </Link>
        <h1 className="text-xl font-bold">文を編集</h1>
      </div>
      <EditSentenceForm sentence={sentence} decks={decks} />
    </main>
  );
}
