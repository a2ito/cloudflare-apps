import { Link } from "@void/react";
import { EntryForm } from "@/components/entry-form";
import type { Props } from "./new.server";

export default function NewEntryPage({ trip, nowStr }: Props) {
  return (
    <div className="space-y-6">
      <Link
        href={`/trips/${trip.id}`}
        className="text-sm text-zinc-500 hover:underline"
      >
        ← {trip.name}
      </Link>
      <h1 className="text-xl font-bold">記録する</h1>
      <EntryForm trip={trip} nowStr={nowStr} />
    </div>
  );
}
