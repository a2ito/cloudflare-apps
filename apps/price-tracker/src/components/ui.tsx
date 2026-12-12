import { Link } from "@void/react";
import {
  type ComponentProps,
  createContext,
  type FormEvent,
  type ReactNode,
  useContext,
} from "react";
import { useHydrated } from "@/lib/use-hydrated";
import { type SendAction, useActionForm } from "@/lib/use-action";

export const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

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

/** いま送信中のフォームがあるか（旧版の useFormStatus の代わり。ActionForm / ConfirmForm が与える） */
const FormPendingContext = createContext(false);

/**
 * 送信ボタン。ハイドレーションが済むまでと、送信中は押せない。
 * JS で受ける作りのため、ハイドレーション前に送ると標準の GET 送信になり、入力が消える。
 */
export function SubmitButton({
  children,
  pendingText = "送信中…",
  ...props
}: ComponentProps<"button"> & { pendingText?: string }) {
  const pending = useContext(FormPendingContext);
  const hydrated = useHydrated();
  return (
    <button
      type="submit"
      disabled={!hydrated || pending}
      className="inline-flex items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
      {...props}
    >
      {pending ? pendingText : children}
    </button>
  );
}

export function LinkButton({
  href,
  children,
  variant = "secondary",
}: {
  href: ComponentProps<typeof Link>["href"];
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  const base =
    "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold shadow-sm";
  const style =
    variant === "primary"
      ? "bg-emerald-600 text-white hover:bg-emerald-700"
      : "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";
  return (
    <Link href={href} className={`${base} ${style}`}>
      {children}
    </Link>
  );
}

export function FormMessage({
  error,
  success,
}: {
  error?: string | null;
  success?: string | null;
}) {
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
      >
        {error}
      </p>
    );
  }
  if (success) {
    return (
      <p
        role="status"
        className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
      >
        {success}
      </p>
    );
  }
  return null;
}

/**
 * ページアクションへ送るフォーム。結果のメッセージは先頭に出す。
 * 成功したら Void が loader を読み直し、画面が更新される（action がリダイレクトを返せばそちらへ移る）。
 */
export function ActionForm({
  send,
  successMessage,
  onSuccess,
  className,
  children,
  formRef,
}: {
  send: SendAction;
  /** 成功したときに出す文言。出さないなら省く（リダイレクトするフォームなど） */
  successMessage?: string;
  onSuccess?: (form: HTMLFormElement) => void;
  className?: string;
  children: ReactNode;
  formRef?: React.Ref<HTMLFormElement>;
}) {
  const { onSubmit, pending, error, succeeded } = useActionForm(send, {
    onSuccess,
  });
  return (
    <form
      ref={formRef}
      onSubmit={(e: FormEvent<HTMLFormElement>) => void onSubmit(e)}
      className={className}
    >
      <FormPendingContext.Provider value={pending}>
        <FormMessage
          error={error}
          success={succeeded ? successMessage : undefined}
        />
        {children}
      </FormPendingContext.Provider>
    </form>
  );
}

/** 削除など取り消せない操作の前に確認ダイアログを出すフォーム */
export function ConfirmForm({
  send,
  message,
  children,
  className,
}: {
  send: SendAction;
  message: string;
  children: ReactNode;
  className?: string;
}) {
  const { onSubmit, pending, error } = useActionForm(send, {
    confirm: message,
  });
  return (
    <form
      onSubmit={(e: FormEvent<HTMLFormElement>) => void onSubmit(e)}
      className={className}
    >
      <FormPendingContext.Provider value={pending}>
        {children}
      </FormPendingContext.Provider>
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}

export function DangerButton({ children, ...props }: ComponentProps<"button">) {
  const pending = useContext(FormPendingContext);
  const hydrated = useHydrated();
  return (
    <button
      type="submit"
      disabled={!hydrated || pending}
      className="inline-flex items-center rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
      {...props}
    >
      {children}
    </button>
  );
}

/** 表の中などに置く、文字だけの送信ボタン（削除など）。ハイドレーションまで・送信中は押せない */
export function TextSubmitButton({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const pending = useContext(FormPendingContext);
  const hydrated = useHydrated();
  return (
    <button
      type="submit"
      disabled={!hydrated || pending}
      className={`${className} disabled:opacity-60`}
    >
      {children}
    </button>
  );
}
