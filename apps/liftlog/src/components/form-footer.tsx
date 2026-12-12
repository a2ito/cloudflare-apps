import type { VoidActionError } from "@void/react";

/**
 * フォームの送信ボタンと、結果のメッセージ。
 * disabled には `!hydrated || form.pending` を渡す。JS で受ける作りのため、ハイドレーション前に送ると
 * 標準の GET 送信になって入力が消える（src/lib/use-hydrated.ts）。
 */
export function FormFooter({
  label,
  disabled,
  error,
  message,
}: {
  label: string;
  disabled: boolean;
  error: VoidActionError | null;
  message?: string | null;
}) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="submit"
        disabled={disabled}
        className="rounded-md bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {label}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error.message}
        </p>
      )}
      {!error && message && <p className="text-sm text-zinc-500">{message}</p>}
    </div>
  );
}
