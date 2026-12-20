import { action, Link } from "@void/react";
import { EditAccountForm } from "@/components/account-form";
import { ActionButton } from "@/components/ui";
import type { Props } from "./edit.server";

export default function EditAccountPage({
  account,
  values,
  debitCandidates,
}: Props) {
  const params = { id: String(account.id) };
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <Link
          href={`/accounts/${account.id}`}
          className="-ml-2 px-2 py-1 text-zinc-500"
        >
          ← 戻る
        </Link>
        <h1 className="text-lg font-bold">口座を編集</h1>
      </div>

      <EditAccountForm
        id={account.id}
        values={values}
        debitCandidates={debitCandidates}
      />

      <section className="space-y-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <div className="space-y-1">
          <ActionButton
            run={() =>
              action("/accounts/[id]?archive", {
                params,
                data: { archived: !account.archived },
              })
            }
          >
            {account.archived ? "使う口座に戻す" : "使わなくなった口座にする"}
          </ActionButton>
          <p className="text-xs text-zinc-500">
            {account.archived
              ? "月の残高の入力画面にまた出します"
              : "記録は残したまま、月の残高の入力画面に出さなくなります。解約した口座は、最後の月に 0 を入れてからこうします"}
          </p>
        </div>
        <ActionButton
          variant="danger"
          confirmMessage={`「${account.name}」と、その記録をすべて消します。よろしいですか？`}
          run={() => action("/accounts/[id]?delete", { params })}
        >
          口座を消す
        </ActionButton>
      </section>
    </main>
  );
}
