import { action, useRouter } from "@void/react";
import { useState } from "react";
import type { ActionUrl, ResolveActionBody } from "void/routes";

/**
 * 記録を 1 件消す・外すボタン。ページアクション（`url`）を呼ぶ。
 * 成功すると Void が画面を読み直すので、消した行は一覧から無くなる。
 */
export function ActionButton<U extends ActionUrl & string>({
  url,
  data,
  className,
  label,
  children,
}: {
  url: U;
  data: ResolveActionBody<U>;
  className: string;
  /** 読み上げ用。見た目が「×」だけのボタンには必ず付ける */
  label?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setPending(true);
    setError(null);
    try {
      const reply = await action(url, { data });
      if (!reply.ok) {
        // 持ち主の違う ID などで断られたときは、理由を出して画面を読み直し、実際の一覧に戻す
        setError(reply.error.message);
        await router.refresh();
      }
    } catch (e) {
      // 通信の失敗やログイン切れ。握りつぶさず、画面に出す
      setError(e instanceof Error ? e.message : "操作に失敗しました");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => void run()}
        aria-label={label}
        className={`${className} disabled:opacity-50`}
      >
        {children}
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </>
  );
}
