import { type ReactNode, useState } from "react";

/** 入力欄の共通の見た目。モバイルで拡大されないよう文字は 16px（text-base）にする */
export const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base dark:border-zinc-700 dark:bg-zinc-900";

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

export function ErrorMessage({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
    >
      {message}
    </p>
  );
}

/** action()（@void/react）の戻り値のうち、ここで使う部分 */
export type ActionReply =
  { ok: true } | { ok: false; error: { message: string } };

/**
 * action() を呼んで、断られたとき・通信に失敗したときのメッセージを返す。成功なら null。
 * 未処理の rejection にしないための共通の受け口。
 */
export async function runAction(
  run: () => Promise<ActionReply>,
): Promise<string | null> {
  try {
    const reply = await run();
    return reply.ok ? null : reply.error.message || "操作に失敗しました";
  } catch (error) {
    console.error("操作に失敗しました", error);
    return "通信に失敗しました。もう一度お試しください";
  }
}

const buttonVariants = {
  quiet:
    "border border-zinc-300 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800",
  danger:
    "border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950",
} as const;

/**
 * ページアクションを呼ぶボタン。削除など取り消せない操作は confirmMessage で確かめてから呼ぶ。
 * 成功すると Void が画面を読み直す（アクションが遷移先を返せばそこへ進む）。
 */
export function ActionButton({
  run,
  confirmMessage,
  variant = "quiet",
  children,
}: {
  run: () => Promise<ActionReply>;
  confirmMessage?: string;
  variant?: keyof typeof buttonVariants;
  children: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setPending(true);
    setError(null);
    setError(await runAction(run));
    setPending(false);
  };

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => void onClick()}
        className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium disabled:opacity-60 ${buttonVariants[variant]}`}
      >
        {pending && <Spinner />}
        {children}
      </button>
      {error && <ErrorMessage message={error} />}
    </div>
  );
}

/** 増減の色。増えたら緑、減ったら赤 */
export function deltaClass(value: number): string {
  if (value > 0) return "text-emerald-600 dark:text-emerald-400";
  if (value < 0) return "text-red-600 dark:text-red-400";
  return "text-zinc-500";
}

export const cardClass =
  "rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950";

export const primaryButtonClass =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50";
