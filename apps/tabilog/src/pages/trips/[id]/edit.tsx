import { action, Link } from "@void/react";
import { TripForm } from "@/components/trip-form";
import { ActionButton } from "@/components/ui";
import type { Props } from "./edit.server";

export default function EditTripPage({ trip }: Props) {
  return (
    <div className="space-y-6">
      <Link
        href={`/trips/${trip.id}`}
        className="text-sm text-zinc-500 hover:underline"
      >
        ← {trip.name}
      </Link>
      <h1 className="text-xl font-bold">旅行を編集</h1>
      <TripForm trip={trip} />

      <div className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <ActionButton
          variant="danger"
          confirmMessage={`「${trip.name}」を削除しますか？記録・写真・コメントもすべて消えます`}
          run={() =>
            action("/trips/[id]/edit?delete", {
              params: { id: String(trip.id) },
            })
          }
        >
          この旅行を削除する
        </ActionButton>
      </div>
    </div>
  );
}
