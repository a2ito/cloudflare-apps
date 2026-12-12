import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { listTrips } from "@/db/queries";
import { requireUser } from "@/server/session";
import { toTripCardView } from "@/server/views";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも記録は渡さない
  if (!(await requireUser(c))) return c.redirect("/login");

  const trips = await listTrips(await getDb());
  // 行をそのまま返すと作成者の id もブラウザに渡る。画面に要る列だけを詰め替える
  return { trips: trips.map(toTripCardView) };
});
