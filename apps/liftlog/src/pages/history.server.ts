import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { deleteWorkout, listWorkouts } from "@/db/queries";
import { toWorkoutView } from "@/lib/view";
import { defineIdAction } from "@/server/action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/** 振り返るのは直近の分で足りるので、ページ送りは付けずに件数で切る */
const LIMIT = 50;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");
  const workouts = await listWorkouts(await getDb(), user.id, LIMIT);
  return { workouts: workouts.map(toWorkoutView) };
});

export const actions = {
  /** 記録を消す。重量は戻さない（上がった重量は目標の画面で直す） */
  delete: defineIdAction(async (user, id) =>
    deleteWorkout(await getDb(), user.id, id),
  ),
};
