import type { ReactNode } from "react";
import { useState } from "react";
import { dangerButtonClass, ErrorMessage, Spinner } from "./ui";

/** action()（@void/react）の戻り値のうち、ここで使う部分 */
type ActionReply = { ok: true } | { ok: false; error: { message: string } };

/**
 * 削除など取り消せない操作のボタン。確認してから、ページアクション（run）を呼ぶ。
 * 成功すると Void が画面を読み直す（アクションが返す遷移先があればそこへ進む）。
 * 断られたとき・通信に失敗したときは、ボタンの下にメッセージを出す。
 */
export function ConfirmActionButton({
  run,
  message,
  children,
}: {
  run: () => Promise<ActionReply>;
  message: string;
  children: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    if (!window.confirm(message)) return;
    setPending(true);
    setError(null);
    try {
      const reply = await run();
      if (!reply.ok) setError(reply.error.message);
    } catch (e) {
      console.error("操作に失敗しました", e);
      setError(
        "操作に失敗しました。通信の状態を確かめて、もう一度お試しください",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => void onClick()}
        className={dangerButtonClass}
      >
        {pending && <Spinner className="mr-2" />}
        {children}
      </button>
      {error && <ErrorMessage message={error} />}
    </div>
  );
}
