import { useForm } from "@void/react";
import { useRef, useState } from "react";
import { parseBulk } from "@/lib/bulk";
import { MAX_NOTE, MAX_SENTENCE } from "@/lib/limits";
import { useHydrated } from "@/lib/use-hydrated";
import type { DeckOption, EditSentenceView } from "@/lib/view";
import { FormMessage } from "./form-message";
import { inputClass, primaryButtonClass } from "./ui";

type Fields = { ja: string; en: string; note: string };

function SentenceFields({
  data,
  setField,
  jaRef,
}: {
  data: Fields;
  setField: (name: keyof Fields, value: string) => void;
  jaRef?: React.Ref<HTMLTextAreaElement>;
}) {
  return (
    <>
      <label className="block space-y-1">
        <span className="text-sm text-zinc-500">日本文</span>
        <textarea
          ref={jaRef}
          name="ja"
          value={data.ja}
          onChange={(e) => setField("ja", e.target.value)}
          required
          maxLength={MAX_SENTENCE}
          rows={2}
          className={inputClass}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm text-zinc-500">英文</span>
        <textarea
          name="en"
          value={data.en}
          onChange={(e) => setField("en", e.target.value)}
          required
          maxLength={MAX_SENTENCE}
          rows={2}
          lang="en"
          className={inputClass}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm text-zinc-500">
          メモ（任意。答えと一緒に出る）
        </span>
        <input
          name="note"
          value={data.note}
          onChange={(e) => setField("note", e.target.value)}
          maxLength={MAX_NOTE}
          className={inputClass}
        />
      </label>
    </>
  );
}

export function NewSentenceForm({ deckId }: { deckId: number }) {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const jaRef = useRef<HTMLTextAreaElement>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const form = useForm(
    "/decks/[id]?addSentence",
    { ja: "", en: "", note: "" },
    {
      params: { id: String(deckId) },
      // 続けて何文も入れるので、保存できたら欄を空にして日本文へ戻す
      resetOnSuccess: true,
      onSuccess: () => {
        setSuccess("登録しました");
        jaRef.current?.focus();
      },
      onError: () => setSuccess(null),
      throwOnError: false,
    },
  );

  return (
    <form action={form.post} className="space-y-3">
      <SentenceFields
        data={form.data}
        setField={(name, value) => form.setData(name, value)}
        jaRef={jaRef}
      />
      <button
        type="submit"
        disabled={!hydrated || form.pending}
        className={primaryButtonClass}
      >
        登録
      </button>
      <FormMessage error={form.error?.message} success={success} />
    </form>
  );
}

export function BulkSentenceForm({ deckId }: { deckId: number }) {
  const hydrated = useHydrated();
  const [success, setSuccess] = useState<string | null>(null);
  // onSuccess は入力を空にする前に呼ばれる。そのときの行数を文言に入れるため、入力のたびに控える
  const textRef = useRef("");
  const form = useForm(
    "/decks/[id]?addBulk",
    { text: "" },
    {
      params: { id: String(deckId) },
      resetOnSuccess: true,
      onSuccess: () => {
        const bulk = parseBulk(textRef.current);
        setSuccess(
          bulk.ok ? `${bulk.pairs.length} 文を登録しました` : "登録しました",
        );
      },
      onError: () => setSuccess(null),
      throwOnError: false,
    },
  );

  return (
    <form action={form.post} className="space-y-3">
      <p className="text-sm text-zinc-500">
        1 行に「日本文 <kbd className="rounded border px-1 text-xs">Tab</kbd>{" "}
        英文」。スプレッドシートの 2 列をコピーして貼り付けられます。
      </p>
      <textarea
        name="text"
        value={form.data.text}
        onChange={(e) => {
          textRef.current = e.target.value;
          form.setData("text", e.target.value);
        }}
        required
        rows={6}
        placeholder={
          "私は学生です。\tI am a student.\nこれはペンです。\tThis is a pen."
        }
        className={`${inputClass} font-mono text-sm`}
      />
      <button
        type="submit"
        disabled={!hydrated || form.pending}
        className={primaryButtonClass}
      >
        まとめて登録
      </button>
      <FormMessage error={form.error?.message} success={success} />
    </form>
  );
}

/** 文を直す。保存できたらアクションがセットの画面へリダイレクトする */
export function EditSentenceForm({
  sentence,
  decks,
}: {
  sentence: EditSentenceView;
  decks: DeckOption[];
}) {
  const hydrated = useHydrated();
  const form = useForm(
    "/sentences/[id]/edit?update",
    {
      deckId: String(sentence.deckId),
      ja: sentence.ja,
      en: sentence.en,
      note: sentence.note ?? "",
    },
    { params: { id: String(sentence.id) }, throwOnError: false },
  );

  return (
    <form action={form.post} className="space-y-3">
      <label className="block space-y-1">
        <span className="text-sm text-zinc-500">セット</span>
        <select
          name="deckId"
          value={form.data.deckId}
          onChange={(e) => form.setData("deckId", e.target.value)}
          className={inputClass}
        >
          {decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <SentenceFields
        data={form.data}
        setField={(name, value) => form.setData(name, value)}
      />
      <button
        type="submit"
        disabled={!hydrated || form.pending}
        className={primaryButtonClass}
      >
        保存
      </button>
      <FormMessage error={form.error?.message} success={null} />
    </form>
  );
}
