import { action, useRouter } from "@void/react";
import { useState } from "react";

/**
 * 記録を 1 件消すボタン。ページアクション（index.server.ts の delete）を呼ぶ。
 * 成功すると Void が画面を読み直すので、消した行は一覧から無くなる。
 */
export function DeleteMealButton({
  id,
  foodName,
}: {
  id: number;
  foodName: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const remove = async () => {
    setPending(true);
    try {
      const reply = await action("/?delete", { data: { id } });
      // 持ち主の違う ID などで断られたときは、画面を読み直して実際の一覧に戻す
      if (!reply.ok) await router.refresh();
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => void remove()}
      aria-label={`${foodName} を削除`}
      className="px-1 text-zinc-400 hover:text-red-600 disabled:opacity-50"
    >
      ×
    </button>
  );
}
