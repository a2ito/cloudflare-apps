import type { MenuWithExercises, WorkoutWithSets } from "@/db/queries";
import type { Exercise } from "@/db/schema";

/**
 * 画面（ブラウザ）に渡す形。loader の戻り値は SSR の埋め込み JSON と JSON 取得でそのままブラウザに届くので、
 * 持ち主の id（user_id）は落として、画面に要る列だけを返す。
 */

export type ExerciseView = Omit<Exercise, "userId">;
export type MenuView = Omit<MenuWithExercises, "userId" | "exercises"> & {
  exercises: (ExerciseView & { itemId: number })[];
};
export type WorkoutView = Omit<WorkoutWithSets, "userId">;

function withoutUserId<T extends { userId: number }>({
  userId,
  ...rest
}: T): Omit<T, "userId"> {
  void userId;
  return rest;
}

export const toExerciseView = (row: Exercise): ExerciseView =>
  withoutUserId(row);

export const toMenuView = (menu: MenuWithExercises): MenuView => ({
  ...withoutUserId(menu),
  exercises: menu.exercises.map(withoutUserId),
});

export const toWorkoutView = (workout: WorkoutWithSets): WorkoutView =>
  withoutUserId(workout);
