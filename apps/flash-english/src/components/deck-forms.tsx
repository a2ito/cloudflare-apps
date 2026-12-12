import { useForm } from "@void/react";
import { useRef, useState } from "react";
import { MAX_DECK_NAME } from "@/lib/limits";
import { useHydrated } from "@/lib/use-hydrated";
import { FormMessage } from "./form-message";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "./ui";

export function NewDeckForm() {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const [success, setSuccess] = useState<string | null>(null);
  // onSuccess は入力を空にする前に呼ばれる。そのときの名前を文言に入れるため、入力のたびに控える
  const nameRef = useRef("");
  const form = useForm(
    "/?addDeck",
    { name: "" },
    {
      // 続けて何セットも作るので、保存できたら欄を空にする
      resetOnSuccess: true,
      onSuccess: () => setSuccess(`「${nameRef.current.trim()}」を作りました`),
      onError: () => setSuccess(null),
      // 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す
      throwOnError: false,
    },
  );

  return (
    <form action={form.post} className="space-y-2">
      <div className="flex gap-2">
        <input
          name="name"
          value={form.data.name}
          onChange={(e) => {
            nameRef.current = e.target.value;
            form.setData("name", e.target.value);
          }}
          required
          maxLength={MAX_DECK_NAME}
          placeholder="新しいセット名（例: 中学1年 be動詞）"
          aria-label="セット名"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!hydrated || form.pending}
          className={`${primaryButtonClass} whitespace-nowrap`}
        >
          作る
        </button>
      </div>
      <FormMessage error={form.error?.message} success={success} />
    </form>
  );
}

/** セットの名前を変える。セットの画面（/decks/[id]）のアクションを呼ぶ */
export function RenameDeckForm({ id, name }: { id: number; name: string }) {
  const hydrated = useHydrated();
  const [success, setSuccess] = useState<string | null>(null);
  const form = useForm(
    "/decks/[id]?rename",
    { name },
    {
      params: { id: String(id) },
      onSuccess: () => setSuccess("名前を変えました"),
      onError: () => setSuccess(null),
      throwOnError: false,
    },
  );

  return (
    <form action={form.post} className="space-y-2">
      <div className="flex gap-2">
        <input
          name="name"
          value={form.data.name}
          onChange={(e) => form.setData("name", e.target.value)}
          required
          maxLength={MAX_DECK_NAME}
          aria-label="セット名"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!hydrated || form.pending}
          className={`${secondaryButtonClass} whitespace-nowrap`}
        >
          名前を変える
        </button>
      </div>
      <FormMessage error={form.error?.message} success={success} />
    </form>
  );
}
