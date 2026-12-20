import { useForm } from "@void/react";
import { useId } from "react";
import {
  ACCOUNT_KIND_LABELS,
  ACCOUNT_KINDS,
  isAccountKind,
  isInvestment,
  MAX_NAME_LENGTH,
} from "@/lib/account-fields";
import type { AccountFormValues } from "@/lib/account-input";
import { useHydrated } from "@/lib/use-hydrated";
import { ErrorMessage, inputClass, primaryButtonClass, Spinner } from "./ui";

/**
 * 保存したら、アクション（accounts/new.server.ts / accounts/[id]/edit.server.ts）が次の画面へ進める。
 * 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す（throwOnError: false）。
 */
const options = { throwOnError: false } as const;

const EMPTY: AccountFormValues = {
  name: "",
  kind: "cash",
  monthlyContribution: "",
  debitAccountId: "",
};

type DebitCandidate = { id: number; name: string };

/** 新規と編集は同じ入力の形（accountFormShape）なので、どちらの useForm の戻り値も受けられる */
type FormModel = ReturnType<typeof useForm<"/accounts/new">>;

export function NewAccountForm({
  debitCandidates,
}: {
  debitCandidates: DebitCandidate[];
}) {
  const form = useForm("/accounts/new", EMPTY, options);
  return (
    <AccountFormView
      form={form}
      debitCandidates={debitCandidates}
      submitLabel="追加する"
    />
  );
}

export function EditAccountForm({
  id,
  values,
  debitCandidates,
}: {
  id: number;
  values: AccountFormValues;
  debitCandidates: DebitCandidate[];
}) {
  const form = useForm("/accounts/[id]/edit", values, {
    ...options,
    params: { id: String(id) },
  });
  return (
    <AccountFormView
      form={form}
      debitCandidates={debitCandidates}
      submitLabel="保存する"
    />
  );
}

const labelClass = "block text-sm font-medium text-zinc-600 dark:text-zinc-300";

function AccountFormView({
  form,
  debitCandidates,
  submitLabel,
}: {
  form: FormModel;
  debitCandidates: DebitCandidate[];
  submitLabel: string;
}) {
  // ハイドレーション前に送ると標準の GET 送信になり入力が消えるので、それまでは送れなくする
  const hydrated = useHydrated();
  const ids = {
    name: useId(),
    kind: useId(),
    contribution: useId(),
    debit: useId(),
  };
  const { data } = form;
  const investment = isAccountKind(data.kind) && isInvestment(data.kind);

  return (
    <form action={form.post} className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor={ids.name} className={labelClass}>
          名前
        </label>
        <input
          id={ids.name}
          value={data.name}
          onChange={(e) => form.setData("name", e.target.value)}
          required
          maxLength={MAX_NAME_LENGTH}
          enterKeyHint="done"
          placeholder="例: 〇〇銀行 普通、〇〇証券 NISA"
          className={inputClass}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={ids.kind} className={labelClass}>
          種別
        </label>
        <select
          id={ids.kind}
          value={data.kind}
          onChange={(e) => form.setData("kind", e.target.value)}
          className={inputClass}
        >
          {ACCOUNT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {ACCOUNT_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
        {data.kind === "liability" && (
          <p className="text-xs text-zinc-500">
            残っている額を正の数で入れてください。純資産から引きます
          </p>
        )}
      </div>

      {investment && (
        <fieldset className="space-y-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <legend className="px-1 text-sm font-semibold">積立</legend>
          <div className="space-y-1.5">
            <label htmlFor={ids.contribution} className={labelClass}>
              毎月の積立額（円）
            </label>
            <input
              id={ids.contribution}
              value={data.monthlyContribution}
              onChange={(e) =>
                form.setData("monthlyContribution", e.target.value)
              }
              inputMode="numeric"
              placeholder="積立なしなら空欄"
              className={`${inputClass} text-right tabular-nums`}
            />
            <p className="text-xs text-zinc-500">
              月の残高の入力画面で、評価額と元本の初期値にこの額を足します
            </p>
          </div>
          {data.monthlyContribution.trim() !== "" && (
            <div className="space-y-1.5">
              <label htmlFor={ids.debit} className={labelClass}>
                引き落とし口座
              </label>
              <select
                id={ids.debit}
                value={data.debitAccountId}
                onChange={(e) => form.setData("debitAccountId", e.target.value)}
                className={inputClass}
              >
                <option value="">設定しない</option>
                {debitCandidates.map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-zinc-500">
                選んだ預金口座の初期値から積立額を引きます（お金が移っただけで純資産が増えて見えないように）
              </p>
            </div>
          )}
        </fieldset>
      )}

      {form.error && <ErrorMessage message={form.error.message} />}

      <button
        type="submit"
        disabled={!hydrated || form.pending}
        className={primaryButtonClass}
      >
        {form.pending && <Spinner />}
        {submitLabel}
      </button>
    </form>
  );
}
