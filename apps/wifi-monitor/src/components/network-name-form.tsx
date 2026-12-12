import { useForm } from "@void/react";
import { MAX_NETWORK_NAME_LENGTH } from "@/lib/limits";
import { useHydrated } from "@/lib/use-hydrated";

export function NetworkNameForm({
  networkId,
  name,
}: {
  networkId: number;
  name: string;
}) {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const form = useForm(
    "/networks/[id]?rename",
    { name },
    {
      params: { id: String(networkId) },
      // 入力の誤り（422）やネットワークが無い（404）は form.error に入る。ログイン切れなど他の失敗も画面に出す
      throwOnError: false,
    },
  );

  return (
    <form action={form.post} className="space-y-1">
      <div className="flex gap-2">
        <input
          name="name"
          value={form.data.name}
          onChange={(e) => form.setData("name", e.target.value)}
          required
          maxLength={MAX_NETWORK_NAME_LENGTH}
          aria-label="ネットワークの名前"
          className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={!hydrated || form.pending}
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          名前を変える
        </button>
      </div>
      {form.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {form.error.message}
        </p>
      )}
      {/* 成功すると既定値が送った値になる。保存の後に書き換え始めたら、保存していない名前を「変えました」と出さない */}
      {form.wasSuccessful && !form.error && !form.hasChanges && (
        <p
          role="status"
          className="text-sm text-emerald-700 dark:text-emerald-400"
        >
          「{form.data.name.trim()}」に変えました
        </p>
      )}
    </form>
  );
}
