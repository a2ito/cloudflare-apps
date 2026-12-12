import { useRouter } from "@void/react";
import { useState } from "react";

/**
 * 押したときに確認を挟み、ページアクションを呼ぶボタン。消すと戻せない操作に使う。
 * 成功すると Void が画面を読み直す（セットを消すときはアクションが一覧へリダイレクトする）。
 * 断られたとき・通信に失敗したときは画面にメッセージを出す。
 */
export function ConfirmActionButton({
  confirmMessage,
  run,
  className,
  children,
}: {
  confirmMessage: string;
  /** action() の呼び出し。結果の ok だけを見る */
  run: () => Promise<{ ok: boolean }>;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    if (!window.confirm(confirmMessage)) return;
    setPending(true);
    setError(null);
    try {
      const reply = await run();
      // 持ち主の違う ID などで断られたときは、画面を読み直して実際の一覧に戻す
      if (!reply.ok) {
        setError("削除できませんでした。もう一度お試しください");
        await router.refresh();
      }
    } catch {
      // 通信失敗などで action() が throw したとき。未処理の rejection にしない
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
        onClick={() => void onClick()}
        className={`${className ?? ""} disabled:opacity-50`}
      >
        {children}
      </button>
      {error && (
        <p
          role="alert"
          className="w-full text-sm text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </>
  );
}
