import { Link, useForm } from "@void/react";
import { useId } from "react";
import {
  cardClass,
  deltaClass,
  ErrorMessage,
  inputClass,
  primaryButtonClass,
  Spinner,
} from "@/components/ui";
import { formatSignedYen, formatYen, parseYen } from "@/lib/money";
import { formatMonth } from "@/lib/month";
import { useHydrated } from "@/lib/use-hydrated";
import type { Props } from "./[month].server";

type Row = Props["rows"][number];
type Entry = { accountId: number; amount: string; principal: string };

/** 入力欄の値を数にする。読めない・空なら null（合計の目安から外す） */
const valueOf = (text: string): number | null => {
  const parsed = parseYen(text);
  return parsed.ok ? parsed.value : null;
};

export default function MonthPage({
  month,
  label,
  previous,
  next,
  saved,
  rows,
}: Props) {
  // 月を切り替えたときに前の月の入力が残らないよう、月ごとに作り直す
  return (
    <MonthForm
      key={month}
      month={month}
      label={label}
      previous={previous}
      next={next}
      saved={saved}
      rows={rows}
    />
  );
}

function MonthForm({ month, label, previous, next, saved, rows }: Props) {
  const hydrated = useHydrated();
  const form = useForm(
    "/months/[month]",
    {
      entries: rows.map((r): Entry => ({
        accountId: r.account.id,
        amount: r.amount,
        principal: r.principal,
      })),
    },
    { throwOnError: false, params: { month } },
  );
  const entries = form.data.entries;

  const setEntry = (index: number, patch: Partial<Entry>) =>
    form.setData(
      "entries",
      entries.map((e, i) => (i === index ? { ...e, ...patch } : e)),
    );

  // 保存前の目安として、入力中の値で純資産を出す
  const netWorth = rows.reduce((sum, row, i) => {
    const value = valueOf(entries[i]?.amount ?? "");
    if (value === null) return sum;
    return sum + (row.account.liability ? -value : value);
  }, 0);

  return (
    <main className="mx-auto max-w-xl px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link
          href={`/months/${previous}`}
          aria-label="前の月"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
        >
          ‹
        </Link>
        <div className="text-center">
          <h1 className="text-lg font-bold">{label}の残高</h1>
          <p className="text-xs text-zinc-500">
            {saved ? "記録済み。直して保存し直せます" : "まだ記録していません"}
          </p>
        </div>
        {next ? (
          <Link
            href={`/months/${next}`}
            aria-label="次の月"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            ›
          </Link>
        ) : (
          <span className="h-11 w-11" />
        )}
      </div>

      {rows.length === 0 ? (
        <div className="space-y-4 py-12 text-center">
          <p className="text-sm text-zinc-500">口座がありません</p>
          <Link href="/accounts/new" className={primaryButtonClass}>
            ＋ 口座を追加
          </Link>
        </div>
      ) : (
        <form action={form.post}>
          <ul className="space-y-3">
            {rows.map((row, index) => (
              <EntryRow
                key={row.account.id}
                row={row}
                entry={entries[index]}
                onChange={(patch) => setEntry(index, patch)}
              />
            ))}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">
            空欄にして保存すると、その口座の{formatMonth(month)}の記録を消します
          </p>

          <div className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
            <div className="mx-auto max-w-xl space-y-2">
              {form.error && <ErrorMessage message={form.error.message} />}
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-zinc-500">純資産（入力中）</p>
                  <p className="truncate font-bold tabular-nums">
                    {formatYen(netWorth)}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={!hydrated || form.pending}
                  className={`${primaryButtonClass} w-auto! px-6`}
                >
                  {form.pending && <Spinner />}
                  保存する
                </button>
              </div>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}

function EntryRow({
  row,
  entry,
  onChange,
}: {
  row: Row;
  entry: Entry | undefined;
  onChange: (patch: Partial<Entry>) => void;
}) {
  const ids = { amount: useId(), principal: useId() };
  const amount = entry?.amount ?? "";
  const principal = entry?.principal ?? "";
  const amountValue = valueOf(amount);
  const principalValue = valueOf(principal);
  const gain =
    amountValue !== null && principalValue !== null
      ? amountValue - principalValue
      : null;
  const { account } = row;

  return (
    <li className={`${cardClass} space-y-3 p-4`}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={ids.amount} className="min-w-0 truncate font-semibold">
          {account.name}
        </label>
        <span className="shrink-0 text-xs text-zinc-500">
          {account.kindLabel}
          {account.archived && "（使っていない）"}
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-xs text-zinc-500">
            {account.liability ? "残高" : "評価額"}
          </span>
          <input
            id={ids.amount}
            value={amount}
            onChange={(e) => onChange({ amount: e.target.value })}
            inputMode="numeric"
            placeholder="未入力"
            className={`${inputClass} text-right tabular-nums`}
          />
        </div>
        {/* 積立で動かした初期値には印を付ける（どこが自動で動いたか分かるように） */}
        {!row.saved && row.adjustment !== 0 && (
          <p className="text-right text-xs text-indigo-600 dark:text-indigo-400">
            {row.adjustment > 0 ? "積立" : "積立の引き落とし"}{" "}
            {formatSignedYen(row.adjustment)} を反映
          </p>
        )}
      </div>

      {account.investment && (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <label
              htmlFor={ids.principal}
              className="w-12 shrink-0 text-xs text-zinc-500"
            >
              元本
            </label>
            <input
              id={ids.principal}
              value={principal}
              onChange={(e) => onChange({ principal: e.target.value })}
              inputMode="numeric"
              placeholder="記録しないなら空欄"
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-indigo-600 dark:text-indigo-400">
              {!row.saved && row.principalAdjustment !== 0
                ? `積立 ${formatSignedYen(row.principalAdjustment)} を反映`
                : ""}
            </span>
            {gain !== null && (
              <span className={deltaClass(gain)}>
                含み益 {formatSignedYen(gain)}
              </span>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
