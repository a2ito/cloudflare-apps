import { action, Link } from "@void/react";
import { useState } from "react";
import {
  cardClass,
  ErrorMessage,
  primaryButtonClass,
  runAction,
} from "@/components/ui";
import { formatYen } from "@/lib/money";
import type { Props } from "./index.server";

type Item = Props["accounts"][number];

export default function AccountsPage({ accounts }: Props) {
  const active = accounts.filter((a) => !a.archived);
  const archived = accounts.filter((a) => a.archived);

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <h1 className="text-lg font-bold">口座</h1>
      <Link href="/accounts/new" className={primaryButtonClass}>
        ＋ 口座を追加
      </Link>

      {active.length === 0 ? (
        <p className="py-12 text-center text-sm text-zinc-500">
          口座はありません
        </p>
      ) : (
        <AccountList items={active} />
      )}

      {archived.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-zinc-500">
            使わなくなった口座
          </h2>
          <AccountList items={archived} />
        </section>
      )}
    </main>
  );
}

function AccountList({ items }: { items: Item[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <AccountRow
          key={item.id}
          item={item}
          first={index === 0}
          last={index === items.length - 1}
        />
      ))}
    </ul>
  );
}

function AccountRow({
  item,
  first,
  last,
}: {
  item: Item;
  first: boolean;
  last: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const move = async (direction: "up" | "down") => {
    setPending(true);
    setError(null);
    setError(
      await runAction(() =>
        action("/accounts?move", { data: { id: item.id, direction } }),
      ),
    );
    setPending(false);
  };

  const arrowClass =
    "flex h-11 w-10 items-center justify-center text-zinc-400 hover:text-zinc-700 disabled:opacity-30 dark:hover:text-zinc-200";

  return (
    <li className={cardClass}>
      <div className="flex items-center">
        <Link
          href={`/accounts/${item.id}`}
          className="min-w-0 flex-1 space-y-0.5 py-3 pl-4"
        >
          <p className="truncate font-medium">{item.name}</p>
          <p className="flex flex-wrap gap-x-2 text-xs text-zinc-500">
            <span>{item.kindLabel}</span>
            {item.monthlyContribution !== null && (
              <span>積立 {formatYen(item.monthlyContribution)}/月</span>
            )}
          </p>
        </Link>
        <div className="shrink-0 px-2 text-right">
          {item.latest ? (
            <>
              <p className="font-medium tabular-nums">
                {item.liability && "-"}
                {formatYen(item.latest.amount)}
              </p>
              <p className="text-xs text-zinc-500">{item.latest.month}</p>
            </>
          ) : (
            <p className="text-xs text-zinc-400">記録なし</p>
          )}
        </div>
        <div className="flex shrink-0 flex-col border-l border-zinc-100 dark:border-zinc-800">
          <button
            type="button"
            aria-label={`${item.name} を上へ`}
            disabled={pending || first}
            onClick={() => void move("up")}
            className={arrowClass}
          >
            ▲
          </button>
          <button
            type="button"
            aria-label={`${item.name} を下へ`}
            disabled={pending || last}
            onClick={() => void move("down")}
            className={arrowClass}
          >
            ▼
          </button>
        </div>
      </div>
      {error && (
        <div className="px-4 pb-3">
          <ErrorMessage message={error} />
        </div>
      )}
    </li>
  );
}
