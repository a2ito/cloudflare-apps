import { Link } from "@void/react";
import { LineChart } from "@/components/line-chart";
import { cardClass, deltaClass, primaryButtonClass } from "@/components/ui";
import {
  formatPercent,
  formatSignedPercent,
  formatSignedYen,
  formatYen,
} from "@/lib/money";
import { formatMonth } from "@/lib/month";
import type { Props } from "./index.server";

/** 配分の帯と凡例の色。種別の数（8）だけ用意する */
const ALLOCATION_COLORS = [
  "bg-indigo-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-sky-500",
  "bg-rose-500",
  "bg-violet-500",
  "bg-teal-500",
  "bg-zinc-400",
];

export default function Home({
  currentMonth,
  hasAccounts,
  history,
  latest,
}: Props) {
  if (!hasAccounts)
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
        <p className="text-zinc-600 dark:text-zinc-300">
          まず、銀行や証券などの口座を登録しましょう
        </p>
        <Link href="/accounts/new" className={primaryButtonClass}>
          ＋ 口座を追加
        </Link>
      </main>
    );

  const hasPrincipal = latest?.gain !== null && latest?.gain !== undefined;
  const recent = [...history].reverse().slice(0, 12);

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <Link href={`/months/${currentMonth}`} className={primaryButtonClass}>
        {formatMonth(currentMonth)}の残高を入力
      </Link>

      {latest === null ? (
        <p className="py-12 text-center text-sm text-zinc-500">
          まだ残高の記録がありません
        </p>
      ) : (
        <>
          <section className={`${cardClass} space-y-3 p-4`}>
            <div className="space-y-0.5">
              <p className="text-sm text-zinc-500">
                純資産（{formatMonth(latest.month)}）
              </p>
              <p className="text-3xl font-bold tabular-nums">
                {formatYen(latest.netWorth)}
              </p>
              {latest.change !== null && (
                <p
                  className={`text-sm tabular-nums ${deltaClass(latest.change)}`}
                >
                  前月から {formatSignedYen(latest.change)}
                </p>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3 text-sm dark:border-zinc-800">
              <div>
                <dt className="text-zinc-500">資産</dt>
                <dd className="font-semibold tabular-nums">
                  {formatYen(latest.assets)}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">負債</dt>
                <dd className="font-semibold tabular-nums">
                  {formatYen(latest.liabilities)}
                </dd>
              </div>
              {hasPrincipal && latest.gain !== null && (
                <>
                  <div>
                    <dt className="text-zinc-500">投資の元本</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatYen(latest.principal)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">含み益</dt>
                    <dd
                      className={`font-semibold tabular-nums ${deltaClass(latest.gain)}`}
                    >
                      {formatSignedYen(latest.gain)}
                      {latest.gainRate !== null && (
                        <span className="ml-1 text-xs">
                          （{formatSignedPercent(latest.gainRate)}）
                        </span>
                      )}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </section>

          {history.length > 1 && (
            <section className={`${cardClass} space-y-2 p-4`}>
              <h2 className="text-sm font-semibold">推移</h2>
              <LineChart
                label="純資産の推移"
                months={history.map((p) => p.month)}
                series={[
                  {
                    name: "純資産",
                    stroke: "stroke-indigo-600 dark:stroke-indigo-400",
                    swatch: "bg-indigo-600",
                    values: history.map((p) => p.netWorth),
                  },
                  ...(hasPrincipal
                    ? [
                        {
                          name: "投資の評価額",
                          stroke: "stroke-emerald-600 dark:stroke-emerald-400",
                          swatch: "bg-emerald-600",
                          values: history.map((p) =>
                            p.principal > 0 ? p.investedValue : null,
                          ),
                        },
                        {
                          name: "投資の元本",
                          stroke: "stroke-zinc-400",
                          swatch: "bg-zinc-400",
                          values: history.map((p) =>
                            p.principal > 0 ? p.principal : null,
                          ),
                          dashed: true,
                        },
                      ]
                    : []),
                ]}
              />
            </section>
          )}

          {latest.allocation.length > 0 && (
            <section className={`${cardClass} space-y-3 p-4`}>
              <h2 className="text-sm font-semibold">資産の配分</h2>
              <div className="flex h-3 overflow-hidden rounded-full">
                {latest.allocation.map((a, i) => (
                  <div
                    key={a.kind}
                    className={ALLOCATION_COLORS[i % ALLOCATION_COLORS.length]}
                    style={{ width: `${a.ratio * 100}%` }}
                  />
                ))}
              </div>
              <ul className="space-y-1.5 text-sm">
                {latest.allocation.map((a, i) => (
                  <li key={a.kind} className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${ALLOCATION_COLORS[i % ALLOCATION_COLORS.length]}`}
                    />
                    <span className="flex-1">{a.label}</span>
                    <span className="tabular-nums">{formatYen(a.amount)}</span>
                    <span className="w-14 text-right text-zinc-500 tabular-nums">
                      {formatPercent(a.ratio)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={`${cardClass} p-4`}>
            <h2 className="mb-2 text-sm font-semibold">月ごとの記録</h2>
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {recent.map((p, i) => {
                const before = recent[i + 1];
                const change = before ? p.netWorth - before.netWorth : null;
                return (
                  <li key={p.month}>
                    <Link
                      href={`/months/${p.month}`}
                      className="flex min-h-11 items-center gap-3 py-2 text-sm"
                    >
                      <span className="flex-1">{formatMonth(p.month)}</span>
                      <span className="font-medium tabular-nums">
                        {formatYen(p.netWorth)}
                      </span>
                      <span
                        className={`w-28 text-right text-xs tabular-nums ${change === null ? "" : deltaClass(change)}`}
                      >
                        {change === null ? "" : formatSignedYen(change)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
