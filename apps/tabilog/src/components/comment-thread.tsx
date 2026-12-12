import { action } from "@void/react";
import { useState } from "react";
import { buildThreads } from "@/lib/comments";
import { formatTimestamp } from "@/lib/datetime";
import type { CommentView } from "@/lib/trip-view";
import { CommentForm } from "./comment-form";
import { ActionButton } from "./ui";

function Avatar({ name, image }: { name: string; image: string | null }) {
  if (image)
    return <img src={image} alt="" className="h-7 w-7 shrink-0 rounded-full" />;
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700 dark:bg-sky-900 dark:text-sky-200">
      {name.slice(0, 1)}
    </span>
  );
}

function CommentBody({
  tripId,
  entryId,
  comment,
}: {
  tripId: number;
  entryId: number;
  comment: CommentView;
}) {
  const name = comment.authorName;
  return (
    <div className="flex gap-2">
      <Avatar name={name} image={comment.authorImage} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-zinc-500">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            {name}
          </span>
          <time dateTime={comment.createdAt}>
            {formatTimestamp(comment.createdAt)}
          </time>
        </p>
        <p className="whitespace-pre-wrap text-sm text-zinc-800 dark:text-zinc-200">
          {comment.body}
        </p>
        {comment.isMine && (
          <ActionButton
            variant="danger"
            confirmMessage="このコメントを削除しますか？（返信も消えます）"
            run={() =>
              action("/trips/[id]/entries/[entryId]?deleteComment", {
                params: { id: String(tripId), entryId: String(entryId) },
                data: { commentId: comment.id },
              })
            }
          >
            削除
          </ActionButton>
        )}
      </div>
    </div>
  );
}

export function CommentThreads({
  tripId,
  entryId,
  comments,
}: {
  tripId: number;
  entryId: number;
  comments: CommentView[];
}) {
  const threads = buildThreads(comments);
  const [replyTo, setReplyTo] = useState<number | null>(null);

  return (
    <div className="space-y-5">
      {threads.length === 0 && (
        <p className="text-sm text-zinc-500">まだコメントはありません</p>
      )}

      {threads.map((thread) => (
        <div
          key={thread.comment.id}
          className="space-y-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
        >
          <CommentBody
            tripId={tripId}
            entryId={entryId}
            comment={thread.comment}
          />

          {thread.replies.length > 0 && (
            <div className="space-y-3 border-l-2 border-zinc-200 pl-3 dark:border-zinc-800">
              {thread.replies.map((reply) => (
                <CommentBody
                  key={reply.id}
                  tripId={tripId}
                  entryId={entryId}
                  comment={reply}
                />
              ))}
            </div>
          )}

          {replyTo === thread.comment.id ? (
            <div className="space-y-2 border-l-2 border-sky-300 pl-3 dark:border-sky-700">
              <CommentForm
                tripId={tripId}
                entryId={entryId}
                parentId={thread.comment.id}
                placeholder="返信を書く…"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-xs text-zinc-500 hover:underline"
              >
                やめる
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setReplyTo(thread.comment.id)}
              className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
            >
              返信する
            </button>
          )}
        </div>
      ))}

      <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <CommentForm tripId={tripId} entryId={entryId} />
      </div>
    </div>
  );
}
