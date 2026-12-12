import { action, Link, type ActionResult } from "@void/react";
import type { ActionUrl } from "void/routes";
import {
  createContext,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
  useContext,
  useState,
} from "react";
import { asHref } from "@/lib/href";
import { useHydrated } from "@/lib/use-hydrated";

export const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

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
 * ページアクションの送り先。url は存在するアクションだけを受け付ける（`/categories/[id]?setHidden` のように、
 * 動的な部分は params で渡す）
 */
export type ActionTarget = {
  url: ActionUrl;
  params?: Record<string, string>;
};

/**
 * action() は URL ごとに params の有無まで型で決まるので、送り先を値として持つこの部品からは、
 * 型の絞り込みを外した形で呼ぶ。url は ActionTarget の時点で検査済み
 */
const send = action as unknown as (
  url: string,
  options: {
    params?: Record<string, string>;
    data: Record<string, string | File>;
  },
) => Promise<ActionResult<unknown, unknown>>;

type ActionFormState = {
  /** 送信中 */
  pending: boolean;
  /** ハイドレーションが済んだか。それまでは送れない */
  hydrated: boolean;
  error: string | null;
  success: string | null;
};

const ActionFormContext = createContext<ActionFormState | null>(null);

function useActionFormState(): ActionFormState {
  const state = useContext(ActionFormContext);
  if (!state) throw new Error("ActionForm の外では使えません");
  return state;
}

/** フォームの値を、action() が送る形（文字列かファイル）にする */
function toActionData(form: FormData): Record<string, string | File> {
  const data: Record<string, string | File> = {};
  for (const [key, value] of form.entries()) data[key] = value;
  return data;
}

type ActionFormProps = Omit<
  ComponentProps<"form">,
  "action" | "method" | "onSubmit" | "children"
> &
  ActionTarget & {
    children: ReactNode;
    /** 送る前に出す確認。取り消されたら送らない */
    confirm?: string;
    /** 成功したときに画面へ出すメッセージ（送った値から作れる） */
    success?: string | ((data: Record<string, string | File>) => string);
    /** 成功したあとに呼ぶ。入力欄を空にするときなど */
    onSuccess?: (form: HTMLFormElement) => void;
    /**
     * メッセージ（エラーと成功）を出す場所。既定はフォームの末尾。
     * 位置を決めたいときは "manual" にして、中に FormMessage を置く
     */
    messages?: "auto" | "manual";
  };

/**
 * ページアクションへ送るフォーム。
 *
 * Void の useForm は入力を state で持つが、このアプリのフォームは項目が動的（スペック項目）で、
 * 画像（File）も送るので、入力は DOM に持たせたまま、送るときに FormData から値を取り出して action() で送る。
 * action() は File があれば multipart、なければ JSON で送り、成功すれば Void が loader を読み直して画面を更新する
 * （アクションが c.redirect を返したときは、その画面へ移る）。
 *
 * 失敗（入力の誤りは 422 のメッセージ、通信の失敗やログイン切れ）は role="alert" で出す。
 * ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまで送信ボタンを無効にする
 * （SubmitButton / DangerButton が ActionForm の状態を見る）。
 */
export function ActionForm({
  url,
  params,
  children,
  confirm,
  success,
  onSuccess,
  messages = "auto",
  ...formProps
}: ActionFormProps) {
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    if (confirm !== undefined && !window.confirm(confirm)) return;

    const form = event.currentTarget;
    const data = toActionData(new FormData(form));
    setPending(true);
    setError(null);
    setDone(null);
    try {
      const reply = await send(url, { params, data });
      if (!reply.ok) {
        setError(reply.error.message);
        return;
      }
      if (success !== undefined)
        setDone(typeof success === "function" ? success(data) : success);
      onSuccess?.(form);
    } catch (error) {
      // 通信失敗やログイン切れ（401）で action() が throw したとき。未処理の rejection にせず、原因はコンソールに残す
      console.error("フォームの送信に失敗しました", error);
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setPending(false);
    }
  };

  return (
    <ActionFormContext value={{ pending, hydrated, error, success: done }}>
      <form {...formProps} onSubmit={(e) => void onSubmit(e)}>
        {children}
        {messages === "auto" && <FormMessage />}
      </form>
    </ActionFormContext>
  );
}

export function SubmitButton({
  children,
  pendingText = "送信中…",
  ...props
}: ComponentProps<"button"> & { pendingText?: string }) {
  const { pending, hydrated } = useActionFormState();
  return (
    <button
      type="submit"
      disabled={!hydrated || pending}
      className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-4 py-2 whitespace-nowrap text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
      {...props}
    >
      {pending ? pendingText : children}
    </button>
  );
}

/**
 * ActionForm の中に置く、見た目を呼び出し側が決める送信ボタン（行の操作や ☆ など）。
 * ハイドレーション前と送信中は押せない
 */
export function ActionButton(props: ComponentProps<"button">) {
  const { pending, hydrated } = useActionFormState();
  return (
    <button
      type="submit"
      {...props}
      disabled={!hydrated || pending || props.disabled}
    />
  );
}

export function LinkButton({
  href,
  children,
  variant = "secondary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  const base =
    "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold shadow-sm";
  const style =
    variant === "primary"
      ? "bg-indigo-600 text-white hover:bg-indigo-700"
      : "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";
  return (
    <Link href={asHref(href)} className={`${base} ${style}`}>
      {children}
    </Link>
  );
}

/** 直前の ActionForm の結果。失敗は alert、成功は status として出す */
export function FormMessage() {
  const { error, success } = useActionFormState();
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
        className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-300"
      >
        {success}
      </p>
    );
  }
  return null;
}

/** 削除など取り消せない操作の前に確認ダイアログを出すフォーム */
export function ConfirmForm({
  message,
  ...props
}: Omit<ComponentProps<typeof ActionForm>, "confirm"> & { message: string }) {
  return <ActionForm confirm={message} {...props} />;
}

export function DangerButton({ children, ...props }: ComponentProps<"button">) {
  const { pending, hydrated } = useActionFormState();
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

/** 中古の価格に付ける印。最安値が中古のときに見落とさないように */
export function UsedBadge() {
  return (
    <span className="mr-1 rounded bg-amber-500 px-1.5 align-middle text-xs font-normal text-white">
      中古
    </span>
  );
}

export function SoldOutBadge() {
  return (
    <span className="mr-1 rounded bg-zinc-500 px-1.5 align-middle text-xs font-normal text-white">
      売り切れ
    </span>
  );
}
