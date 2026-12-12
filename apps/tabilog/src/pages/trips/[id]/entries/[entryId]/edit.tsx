import { action, Link } from "@void/react";
import { EntryForm } from "@/components/entry-form";
import { ActionButton } from "@/components/ui";
import type { Props } from "./edit.server";

export default function EditEntryPage({ trip, entry, nowStr }: Props) {
  return (
    <div className="space-y-6">
      <Link
        href={`/trips/${trip.id}/entries/${entry.id}`}
        className="text-sm text-zinc-500 hover:underline"
      >
        ← {entry.title}
      </Link>
      <h1 className="text-xl font-bold">記録を編集</h1>
      <EntryForm trip={trip} entry={entry} nowStr={nowStr} />

      <div className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <ActionButton
          variant="danger"
          confirmMessage={`「${entry.title}」を削除しますか？写真とコメントも消えます`}
          run={() =>
            action("/trips/[id]/entries/[entryId]/edit?delete", {
              params: { id: String(trip.id), entryId: String(entry.id) },
            })
          }
        >
          この記録を削除する
        </ActionButton>
      </div>
    </div>
  );
}
