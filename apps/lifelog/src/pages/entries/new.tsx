import { NewEntryForm } from "@/components/entry-form";
import type { Props } from "./new.server";

export default function NewEntryPage({ defaultHappenedAt }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <h1 className="text-lg font-bold">日記を書く</h1>
      <NewEntryForm initial={{ happenedAt: defaultHappenedAt, body: "" }} />
    </main>
  );
}
