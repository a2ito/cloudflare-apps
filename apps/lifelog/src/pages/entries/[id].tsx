import { action, Link } from "@void/react";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { PhotoGallery } from "@/components/photo-gallery";
import { LinkButton } from "@/components/ui";
import { formatDay, formatTime } from "@/lib/datetime";
import type { Props } from "./[id].server";

export default function EntryPage({ entry }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-zinc-500 hover:underline">
          ← 一覧
        </Link>
        <LinkButton href={`/entries/${entry.id}/edit`}>編集</LinkButton>
      </div>

      <header>
        <h1 className="text-lg font-bold">{formatDay(entry.happenedAt)}</h1>
        <p className="text-sm text-zinc-500">{formatTime(entry.happenedAt)}</p>
      </header>

      {entry.body && (
        <p className="whitespace-pre-wrap leading-relaxed">{entry.body}</p>
      )}

      {entry.photos.length > 0 && (
        <PhotoGallery entryId={entry.id} photos={entry.photos} />
      )}

      <ConfirmActionButton
        run={() =>
          action("/entries/[id]?deleteEntry", {
            params: { id: String(entry.id) },
          })
        }
        message="この日記を削除しますか？写真も一緒に消えます"
      >
        日記を削除
      </ConfirmActionButton>
    </main>
  );
}
