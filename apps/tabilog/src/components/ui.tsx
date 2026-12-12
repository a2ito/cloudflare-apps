import { Link } from "@void/react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { LinkPending } from "./link-pending";
import { Spinner } from "./spinner";

export { Spinner };

export const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
        {label}
      </span>
      {children}
      {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

/**
 * 送信ボタン。処理中は押せず、ぐるぐるを出す。
 * pending は useForm の form.pending を渡す。disabled はハイドレーション前に送らせないために使う。
 */
export function SubmitButton({
  children,
  pending,
  pendingText = "送信中…",
  disabled,
  ...props
}: Omit<ComponentProps<"button">, "type"> & {
  pending: boolean;
  pendingText?: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="inline-flex items-center justify-center rounded-md bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
      {...props}
    >
      {pending ? (
        <>
          <Spinner className="mr-2" />
          {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function LinkButton({
  href,
  children,
  variant = "secondary",
  reloadDocument = false,
}: {
  href: ComponentProps<typeof Link>["href"];
  children: ReactNode;
  variant?: "primary" | "secondary";
  /** 画面の中で遷移せず、ブラウザの通常の遷移にする（圏外の案内ページなど、通信が不安定なとき） */
  reloadDocument?: boolean;
}) {
  const base =
    "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold shadow-sm";
  const style =
    variant === "primary"
      ? "bg-sky-600 text-white hover:bg-sky-700"
      : "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";
  return (
    <Link
      href={href}
      reloadDocument={reloadDocument}
      className={`${base} ${style}`}
    >
      {({ pending }) => (
        <>
          {children}
          <LinkPending pending={pending} className="ml-2" />
        </>
      )}
    </Link>
  );
}

/** 画面に出すエラー。role="alert" で読み上げにも伝える */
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
type ActionReply = { ok: true } | { ok: false; error: { message: string } };

const quietButtonClass =
  "inline-flex items-center rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800";
const dangerButtonClass =
  "inline-flex items-center rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950";

/**
 * ページアクション（run）を呼ぶボタン。削除など取り消せない操作は confirmMessage で確認してから呼ぶ。
 * 成功すると Void が画面を読み直す（アクションが返す遷移先があればそこへ進む）。
 * 処理中は押せず、ぐるぐるを出す。断られたとき・通信に失敗したときは、ボタンの下にメッセージを出す。
 */
export function ActionButton({
  run,
  confirmMessage,
  variant = "quiet",
  children,
}: {
  run: () => Promise<ActionReply>;
  confirmMessage?: string;
  variant?: "quiet" | "danger";
  children: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setPending(true);
    setError(null);
    try {
      const reply = await run();
      if (!reply.ok) setError(reply.error.message);
    } catch (e) {
      // 通信失敗などで action() が throw したとき。未処理の rejection にせず、原因はコンソールに残す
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
        className={variant === "danger" ? dangerButtonClass : quietButtonClass}
      >
        {pending && <Spinner className="mr-2" />}
        {children}
      </button>
      {error && <ErrorMessage message={error} />}
    </div>
  );
}
