import { useForm } from "@void/react";
import { useRef } from "react";
import { MAX_KCAL } from "@/lib/limits";
import { useHydrated } from "@/lib/use-hydrated";

export function MealForm({ eatenOn }: { eatenOn: string }) {
  const foodRef = useRef<HTMLInputElement>(null);
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const form = useForm(
    "/?add",
    { eatenOn, foodName: "", kcal: "" },
    {
      // 続けて何品も入れるので、保存できたら欄を空にして食品名へ戻す
      resetOnSuccess: true,
      onSuccess: () => foodRef.current?.focus(),
      // 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す
      throwOnError: false,
    },
  );

  return (
    <form action={form.post} className="space-y-2">
      <div className="flex gap-2">
        <input
          ref={foodRef}
          name="foodName"
          value={form.data.foodName}
          onChange={(e) => form.setData("foodName", e.target.value)}
          required
          maxLength={100}
          placeholder="食品名"
          aria-label="食品名"
          className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <input
          name="kcal"
          value={form.data.kcal}
          onChange={(e) => form.setData("kcal", e.target.value)}
          type="number"
          inputMode="numeric"
          required
          min={0}
          max={MAX_KCAL}
          step={1}
          placeholder="kcal"
          aria-label="カロリー（kcal）"
          className="w-24 rounded-md border border-zinc-300 bg-white px-3 py-2 text-right dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={!hydrated || form.pending}
          className="rounded-md bg-orange-500 px-4 py-2 font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
        >
          記録
        </button>
      </div>
      {form.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {form.error.message}
        </p>
      )}
    </form>
  );
}
