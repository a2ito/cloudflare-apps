import { Link } from "@void/react";
import { NewAccountForm } from "@/components/account-form";
import type { Props } from "./new.server";

export default function NewAccountPage({ debitCandidates }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <Link href="/accounts" className="-ml-2 px-2 py-1 text-zinc-500">
          ← 口座
        </Link>
        <h1 className="text-lg font-bold">口座を追加</h1>
      </div>
      <NewAccountForm debitCandidates={debitCandidates} />
    </main>
  );
}
