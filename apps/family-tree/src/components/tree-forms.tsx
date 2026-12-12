import { action } from "@void/react";
import { MAX_TREE_NAME } from "@/lib/constants";
import { useHydrated } from "@/lib/use-hydrated";
import { useMutation } from "@/lib/use-mutation";
import {
  dangerButtonClass,
  FormMessage,
  inputClass,
  primaryButtonClass,
  submitForm,
} from "./ui";

/*
 * どのフォームも、ハイドレーションが済むまで送信ボタンを無効にする。JS（onSubmit）で受ける作りなので、
 * ハイドレーション前に送るとブラウザの標準の送信（GET で同じ URL へ）になり、入力が消えるため。
 * ボタンが無効なら Enter キーでの暗黙の送信も起きない。
 */

export function CreateTreeForm() {
  const hydrated = useHydrated();
  const { state, pending, run } = useMutation((data) =>
    action("/?createTree", { data }),
  );
  return (
    <form onSubmit={submitForm(run)} className="space-y-2">
      <div className="flex gap-2">
        <input
          name="name"
          required
          maxLength={MAX_TREE_NAME}
          placeholder="家系図の名前（例: 山田家）"
          aria-label="家系図の名前"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!hydrated || pending}
          className={`${primaryButtonClass} shrink-0`}
        >
          作成
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function RenameTreeForm({
  treeId,
  name,
}: {
  treeId: number;
  name: string;
}) {
  const hydrated = useHydrated();
  const { state, pending, run } = useMutation((data) =>
    action("/trees/[id]/settings?rename", {
      params: { id: String(treeId) },
      data,
    }),
  );
  return (
    <form onSubmit={submitForm(run)} className="space-y-2">
      <div className="flex gap-2">
        <input
          name="name"
          required
          maxLength={MAX_TREE_NAME}
          defaultValue={name}
          aria-label="家系図の名前"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!hydrated || pending}
          className={`${primaryButtonClass} shrink-0`}
        >
          変更
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function AddMemberForm({ treeId }: { treeId: number }) {
  const hydrated = useHydrated();
  const { state, pending, run } = useMutation((data) =>
    action("/trees/[id]/settings?addMember", {
      params: { id: String(treeId) },
      data,
    }),
  );
  return (
    <form onSubmit={submitForm(run)} className="space-y-2">
      <div className="flex gap-2">
        <input
          name="email"
          type="email"
          required
          placeholder="共有する相手の Google アカウント"
          aria-label="共有する相手のメールアドレス"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!hydrated || pending}
          className={`${primaryButtonClass} shrink-0`}
        >
          共有
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function RemoveMemberButton({
  treeId,
  email,
}: {
  treeId: number;
  email: string;
}) {
  const hydrated = useHydrated();
  const { state, pending, run } = useMutation(() =>
    action("/trees/[id]/settings?removeMember", {
      params: { id: String(treeId) },
      data: { email },
    }),
  );
  return (
    <div className="flex items-center gap-2">
      {state.error && <FormMessage state={state} />}
      <button
        type="button"
        disabled={!hydrated || pending}
        onClick={() => void run({})}
        aria-label={`${email} との共有をやめる`}
        className="px-1 text-sm text-zinc-400 hover:text-red-600 disabled:opacity-50"
      >
        外す
      </button>
    </div>
  );
}

export function DeleteTreeForm({
  treeId,
  name,
}: {
  treeId: number;
  name: string;
}) {
  const hydrated = useHydrated();
  const { state, pending, run } = useMutation((data) =>
    action("/trees/[id]/settings?deleteTree", {
      params: { id: String(treeId) },
      data,
    }),
  );
  return (
    <form onSubmit={submitForm(run)} className="space-y-2">
      <p className="text-sm">
        家系図と、載っている人物・つながりをすべて消します。元に戻せません。
        確認のため「<span className="font-semibold">{name}</span>
        」と入力してください。
      </p>
      <div className="flex gap-2">
        <input
          name="confirm"
          required
          autoComplete="off"
          aria-label="確認のため家系図の名前を入力"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!hydrated || pending}
          className={`${dangerButtonClass} shrink-0`}
        >
          削除
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
