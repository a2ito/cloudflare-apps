import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { listAccounts, listSnapshots } from "@/db/queries";
import { ACCOUNT_KIND_LABELS } from "@/lib/account-fields";
import { currentMonth } from "@/lib/month";
import { summarize } from "@/lib/summary";
import { requireUser } from "@/server/session";
import { toLedgerAccount, toLedgerSnapshot } from "@/server/views";

export type Props = InferProps<typeof loader>;

/** ホーム。いまの純資産・含み益・配分と、月ごとの推移 */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも記録は渡さない
  if (!user) return c.redirect("/login");

  const db = await getDb();
  const [accounts, snapshots] = await Promise.all([
    listAccounts(db, user.id),
    listSnapshots(db, user.id),
  ]);
  const { history, latest } = summarize(
    accounts.map(toLedgerAccount),
    snapshots.map(toLedgerSnapshot),
  );
  return {
    // 「今月」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
    currentMonth: currentMonth(),
    hasAccounts: accounts.length > 0,
    history: history.map((p) => ({
      month: p.month,
      netWorth: p.netWorth,
      investedValue: p.investedValue,
      principal: p.principal,
    })),
    latest: latest && {
      month: latest.month,
      netWorth: latest.netWorth,
      assets: latest.assets,
      liabilities: latest.liabilities,
      change: latest.change,
      gain: latest.gain,
      gainRate: latest.gainRate,
      principal: latest.principal,
      allocation: latest.allocation.map((a) => ({
        ...a,
        label: ACCOUNT_KIND_LABELS[a.kind],
      })),
    },
  };
});
