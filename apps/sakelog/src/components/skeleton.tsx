import type { SkeletonKind } from "@/lib/loading-view";

/**
 * 読み込み中に出す骨組み。
 *
 * 画面が前のページのまま固まって見えるのを防ぐのが目的なので、
 * 実物と同じ大きさ・同じ並びにして、表示が切り替わったときに
 * 中身だけが入れ替わったように見せる。
 */

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800 ${className}`}
    />
  );
}

/** 一覧のカード（左にサムネイル、右に銘柄と評価） */
export function WineCardSkeleton() {
  return (
    <div className="flex gap-3 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <Skeleton className="h-20 w-20 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-5 w-16 shrink-0" />
    </div>
  );
}

/** 入力欄が縦に並ぶフォーム */
export function FormSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-1">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
      <Skeleton className="h-10 w-32" />
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-10 w-28" />
      </div>
      <Skeleton className="h-40 w-full" />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <WineCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

function GuideSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-10 w-full" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-16 w-full" />
        </div>
      ))}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-20" />
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-28 w-full" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-24" />
        ))}
      </div>
    </div>
  );
}

function FormPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-7 w-48" />
      <FormSkeleton rows={8} />
    </div>
  );
}

/** 行き先の形に合う骨組み（選び方は src/lib/loading-view.ts） */
export function PageSkeleton({ kind }: { kind: SkeletonKind }) {
  switch (kind) {
    case "list":
      return <ListSkeleton />;
    case "guide":
      return <GuideSkeleton />;
    case "detail":
      return <DetailSkeleton />;
    case "form":
      return <FormPageSkeleton />;
  }
}
