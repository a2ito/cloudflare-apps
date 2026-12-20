import { Link } from "@void/react";
import { LineChart } from "@/components/line-chart";
import { cardClass, deltaClass } from "@/components/ui";
import { formatSignedYen, formatYen } from "@/lib/money";
import type { Props } from "./[id].server";

export default function AccountPage({
  account,
  debitAccountName,
  chart,
  records,
}: Props) {
  const hasPrincipal = chart.some((p) => p.principal !== null);

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <Link href="/accounts" className="-ml-2 px-2 py-1 text-zinc-500">
          ← 口座
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">
          {account.name}
        </h1>
        <Link
          href={`/accounts/${account.id}/edit`}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
        >
          編集
        </Link>
      </div>

      <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-zinc-500">
        <span>{account.kindLabel}</span>
        {account.archived && <span>使っていない</span>}
        {account.monthlyContribution !== null && (
          <span>
            積立 {formatYen(account.monthlyContribution)}/月
            {debitAccountName && `（${debitAccountName} から）`}
          </span>
        )}
      </p>

      {chart.length > 1 && (
        <section className={`${cardClass} p-4`}>
          <LineChart
            label={`${account.name} の推移`}
            months={chart.map((p) => p.month)}
            series={[
              {
                name: account.liability ? "残高" : "評価額",
                stroke: "stroke-indigo-600 dark:stroke-indigo-400",
                swatch: "bg-indigo-600",
                values: chart.map((p) => p.amount),
              },
              ...(hasPrincipal
                ? [
                    {
                      name: "元本",
                      stroke: "stroke-zinc-400",
                      swatch: "bg-zinc-400",
                      values: chart.map((p) => p.principal),
                      dashed: true,
                    },
                  ]
                : []),
            ]}
          />
        </section>
      )}

      {records.length === 0 ? (
        <p className="py-12 text-center text-sm text-zinc-500">
          まだ記録がありません
        </p>
      ) : (
        <section className={`${cardClass} p-4`}>
          <h2 className="mb-2 text-sm font-semibold">月ごとの記録</h2>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {records.map((r) => (
              <li key={r.month}>
                <Link
                  href={`/months/${r.month}`}
                  className="flex min-h-11 items-center gap-3 py-2 text-sm"
                >
                  <span className="flex-1">{r.label}</span>
                  <span className="text-right">
                    <span className="block font-medium tabular-nums">
                      {formatYen(r.amount)}
                    </span>
                    {r.principal !== null && r.gain !== null && (
                      <span className="block text-xs text-zinc-500 tabular-nums">
                        元本 {formatYen(r.principal)}{" "}
                        <span className={deltaClass(r.gain)}>
                          {formatSignedYen(r.gain)}
                        </span>
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
