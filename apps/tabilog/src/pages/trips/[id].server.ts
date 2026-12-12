import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { getTrip, listEntries } from "@/db/queries";
import { isEntryKind } from "@/lib/entry-kinds";
import { parseId } from "@/lib/form";
import { getPhotoBaseUrl } from "@/lib/photos";
import { requireUser } from "@/server/session";
import { toEntryCardView, toTripView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも記録は渡さない
  if (!(await requireUser(c))) return c.redirect("/login");

  const tripId = parseId(c.req.param("id"));
  if (tripId === null) return c.notFound();

  const db = await getDb();
  const trip = await getTrip(db, tripId);
  if (!trip) return c.notFound();

  const kindParam = c.req.query("kind");
  const kind = kindParam && isEntryKind(kindParam) ? kindParam : undefined;
  const ratingParam = Number(c.req.query("rating"));
  const minRating =
    Number.isInteger(ratingParam) && ratingParam >= 1 && ratingParam <= 5
      ? ratingParam
      : undefined;
  const areaParam = Number(c.req.query("area"));
  // 他の旅行のエリア ID を渡されても効かないようにする
  const activeArea = trip.areas.find((a) => a.id === areaParam);

  const [entries, photoBase] = await Promise.all([
    listEntries(db, tripId, {
      kind,
      areaId: activeArea?.id,
      minRating,
    }),
    getPhotoBaseUrl(),
  ]);

  return {
    // 行をそのまま返すと作成者・記録者の id もブラウザに渡る。画面に要る列だけを詰め替える
    trip: toTripView(trip),
    entries: entries.map((entry) => toEntryCardView(entry, photoBase)),
    kind: kind ?? null,
    minRating: minRating ?? null,
    areaId: activeArea?.id ?? null,
  };
});
