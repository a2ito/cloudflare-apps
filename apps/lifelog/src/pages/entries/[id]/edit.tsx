import { Link } from "@void/react";
import { EditEntryForm } from "@/components/entry-form";
import type { Props } from "./edit.server";

export default function EditEntryPage({ entry }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">日記を直す</h1>
        <Link
          href={`/entries/${entry.id}`}
          className="text-sm text-zinc-500 hover:underline"
        >
          戻る
        </Link>
      </div>
      <EditEntryForm
        entryId={entry.id}
        initial={{ happenedAt: entry.happenedAt, body: entry.body }}
        photoCount={entry.photoCount}
      />
      {entry.photoCount > 0 && (
        <p className="text-xs text-zinc-500">
          付いている写真の削除は、日記の詳細画面から行えます
        </p>
      )}
    </main>
  );
}
