import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { listAccounts, listSnapshots, saveMonth } from "@/db/queries";
import { formatYenInput } from "@/lib/money";
import { currentMonth, formatMonth, isMonth, shiftMonth } from "@/lib/month";
import { monthFormShape, parseMonthEntries } from "@/lib/month-input";
import { prefillMonth } from "@/lib/prefill";
import type { HandlerContext } from "@/server/session";
import { requireUser } from "@/server/session";
import {
  toAccountView,
  toLedgerAccount,
  toLedgerSnapshot,
} from "@/server/views";

export type Props = InferProps<typeof loader>;

/** URL の月。形が違う・まだ来ていない月は null（先の月に入れてしまうのを防ぐ） */
function monthOf(c: HandlerContext): string | null {
  const month = c.req.param("month") ?? "";
  return isMonth(month) && month <= currentMonth() ? month : null;
}

/**
 * 月の残高の入力。口座ごとに、この月の記録があればその値を、無ければ前の記録に積立を足した値を
 * 初期値にする（src/lib/prefill.ts）。
 */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");
  const month = monthOf(c);
  if (month === null) return c.notFound();

  const db = await getDb();
  const [accounts, snapshots] = await Promise.all([
    listAccounts(db, user.id),
    listSnapshots(db, user.id),
  ]);
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const rows = prefillMonth(
    month,
    accounts.map(toLedgerAccount),
    snapshots.map(toLedgerSnapshot),
  ).flatMap((row) => {
    const account = byId.get(row.accountId);
    if (!account) return [];
    return [
      {
        account: toAccountView(account),
        amount: formatYenInput(row.amount),
        principal: formatYenInput(row.principal),
        saved: row.saved,
        adjustment: row.adjustment,
        principalAdjustment: row.principalAdjustment,
      },
    ];
  });
  const next = shiftMonth(month, 1);
  return {
    month,
    label: formatMonth(month),
    previous: shiftMonth(month, -1),
    next: next <= currentMonth() ? next : null,
    saved: rows.some((r) => r.saved),
    rows,
  };
});

/**
 * 1 か月分の残高を保存する。保存したらホームへ戻る。
 * 入力の誤りは 422 で返す。画面（form.error）はこのメッセージをそのまま出す。
 */
export const action = defineHandler.withValidator({ body: monthFormShape })(
  async (c, { body }) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);
    const month = monthOf(c);
    if (month === null) return c.text("月が正しくありません", 400);

    const db = await getDb();
    const [accounts, snapshots] = await Promise.all([
      listAccounts(db, user.id),
      listSnapshots(db, user.id),
    ]);
    // 受け付けるのは入力画面に出す口座だけ（使わなくなった口座に、記録の無い月を作らせない）
    const shown = new Set(
      prefillMonth(
        month,
        accounts.map(toLedgerAccount),
        snapshots.map(toLedgerSnapshot),
      ).map((row) => row.accountId),
    );
    const owned = accounts
      .filter((a) => shown.has(a.id))
      .map((a) => ({ ...toLedgerAccount(a), name: a.name }));
    const parsed = parseMonthEntries(body, owned);
    if (!parsed.ok) return c.text(parsed.error, 422);
    await saveMonth(db, user.id, month, parsed.data);
    return c.redirect("/");
  },
);

export const head = defineHead(() => ({ title: "残高を入力 | 資産ログ" }));
