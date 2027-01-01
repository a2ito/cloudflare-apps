import { useRouter } from "@void/react";
import { useEffect, useState } from "react";
import { refreshUnlessSending } from "@/lib/sending";

/**
 * 準リアルタイムの更新。他の人の操作は、一定間隔で画面（loader）を読み直して拾う。
 * 参加者が 2 人以上で、タブが表示されているときだけ回す。
 * Durable Object や WebSocket は使わない（旧版からの約束。D1 だけで動く）。
 */
export function PollingRefresher({
  intervalMs = 3000,
  participantsCount,
}: {
  intervalMs?: number;
  participantsCount: number;
}) {
  const router = useRouter();
  const [polling, setPolling] = useState(false);

  const canPoll = participantsCount > 1;

  useEffect(() => {
    if (!canPoll) return;

    let timer: ReturnType<typeof setInterval> | null = null;

    const tick = () => {
      setPolling(true);
      refreshUnlessSending(() => router.refresh());
      setTimeout(() => setPolling(false), 400);
    };
    const start = () => {
      timer ??= setInterval(tick, intervalMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        stop();
      } else {
        // 見ていなかった間の変化をすぐ拾ってから、定期更新を再開する
        refreshUnlessSending(() => router.refresh());
        start();
      }
    };

    start();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [router, intervalMs, canPoll]);

  if (!canPoll || !polling) return null;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full bg-slate-800 px-4 py-2 shadow-lg">
      <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
      <span className="text-xs text-slate-200">更新中…</span>
    </div>
  );
}
