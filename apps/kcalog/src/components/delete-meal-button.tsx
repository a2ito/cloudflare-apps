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
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setPending(true);
    setError(null);
    try {
      const reply = await action("/?delete", { data: { id } });
      // 持ち主の違う ID などで断られたときは、画面を読み直して実際の一覧に戻す
      if (!reply.ok) {
        setError("削除できませんでした。もう一度お試しください");
        await router.refresh();
      }
    } catch (error) {
      // 通信失敗などで action() が throw したとき。未処理の rejection にせず、原因はコンソールに残す
      console.error("食事の削除に失敗しました", error);
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => void remove()}
        aria-label={`${foodName} を削除`}
        className="px-1 text-zinc-400 hover:text-red-600 disabled:opacity-50"
      >
        ×
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-red-600">
          {error}
        </p>
      )}
    </>
  );
}
