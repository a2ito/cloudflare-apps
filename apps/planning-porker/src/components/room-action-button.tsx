import { whileSending } from "@/lib/sending";
import { action, useRouter } from "@void/react";
import { useState, type ReactNode } from "react";
import { useHydrated } from "@/lib/use-hydrated";

/**
 * ルームの全員に効く操作（Reveal・再投票）のボタン。ページアクション（[id].server.ts）を呼ぶ。
 * 成功すると Void が画面を読み直す。
 */
export function RoomActionButton({
  roomId,
  name,
  className,
  children,
}: {
  roomId: string;
  name: "reveal" | "reset";
  className: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);

  const run = async () => {
    setPending(true);
    try {
      const reply = await whileSending(() =>
        action(`/room/[id]?${name}`, {
          params: { id: roomId },
        }),
      );
      // 断られたときは、画面を読み直して実際の状態に戻す
      if (!reply.ok) await router.refresh();
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      type="button"
      disabled={!hydrated || pending}
      onClick={() => void run()}
      className={`${className} disabled:opacity-50`}
    >
      {children}
    </button>
  );
}
