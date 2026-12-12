import { action } from "@void/react";
import { useState } from "react";

/**
 * 計測の記録ごと消して戻せないので、押したら一度確かめる。
 * 成功すると、アクションの redirect で一覧へ戻る。
 */
export function DeleteDeviceButton({
  deviceId,
  deviceName,
}: {
  deviceId: number;
  deviceName: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    if (!confirm(`「${deviceName}」と計測の記録を消します。元に戻せません。`))
      return;
    setPending(true);
    setError(null);
    try {
      const reply = await action("/devices/[id]?delete", {
        params: { id: String(deviceId) },
      });
      if (!reply.ok) setError(reply.error.message);
    } catch (e) {
      setError(
        `削除に失敗しました（${e instanceof Error ? e.message : String(e)}）`,
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-1 border-t border-zinc-200 pt-4 dark:border-zinc-800">
      <button
        type="button"
        disabled={pending}
        onClick={() => void remove()}
        className="text-sm text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
      >
        この端末と計測の記録を消す
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
