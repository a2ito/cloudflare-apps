import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import {
  addMenuItem,
  createExercise,
  createMenu,
  deleteExercise,
  deleteMenu,
  listExercises,
  listMenus,
  removeMenuItem,
  updateExercise,
} from "@/db/queries";
import { idSchema, parseInput } from "@/lib/form";
import {
  exerciseFormShape,
  exerciseSchema,
  menuFormShape,
  menuItemFormShape,
  menuItemSchema,
  menuSchema,
  updateExerciseFormShape,
} from "@/lib/plan-input";
import { defineIdAction, withUser } from "@/server/action";
import { toExerciseView, toMenuView } from "@/lib/view";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const db = await getDb();
  const [exercises, menus] = await Promise.all([
    listExercises(db, user.id),
    listMenus(db, user.id),
  ]);
  return {
    exercises: exercises.map(toExerciseView),
    menus: menus.map(toMenuView),
  };
});

/**
 * 種目・メニューの作成と変更。成功したら何も返さず、Void が loader を読み直す
 * （目標を変えると今日のメニューの予定も変わるが、「/」も表示のたびに読み直す）。
 * 入力の誤りは 422 のメッセージで返し、画面（form.error）がそのまま出す。
 * 記録は持ち主でしか触れない（queries.ts が user_id で絞る）。
 */
export const actions = {
  addExercise: defineHandler.withValidator({ body: exerciseFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const parsed = parseInput(exerciseSchema, body);
        if (!parsed.ok) return c.text(parsed.error, 422);
        await createExercise(await getDb(), user.id, parsed.data);
      }),
  ),

  updateExercise: defineHandler.withValidator({
    body: updateExerciseFormShape,
  })(async (c, { body }) =>
    withUser(c, async (user) => {
      const id = idSchema.safeParse(body.id);
      if (!id.success) return c.text("ID が不正です", 422);
      const parsed = parseInput(exerciseSchema, body);
      if (!parsed.ok) return c.text(parsed.error, 422);

      if (!(await updateExercise(await getDb(), user.id, id.data, parsed.data)))
        return c.text("種目が見つかりません", 422);
    }),
  ),

  deleteExercise: defineIdAction(async (user, id) =>
    deleteExercise(await getDb(), user.id, id),
  ),

  addMenu: defineHandler.withValidator({ body: menuFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const parsed = parseInput(menuSchema, body);
        if (!parsed.ok) return c.text(parsed.error, 422);
        await createMenu(await getDb(), user.id, parsed.data.name);
      }),
  ),

  deleteMenu: defineIdAction(async (user, id) =>
    deleteMenu(await getDb(), user.id, id),
  ),

  addMenuItem: defineHandler.withValidator({ body: menuItemFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const parsed = parseInput(menuItemSchema, body);
        if (!parsed.ok) return c.text("種目を選んでください", 422);

        // 自分のメニューと自分の種目の組だけ入る（addMenuItem が持ち主で確かめる）
        const added = await addMenuItem(
          await getDb(),
          user.id,
          parsed.data.menuId,
          parsed.data.exerciseId,
        );
        if (!added) return c.text("この種目はすでに入っています", 422);
      }),
  ),

  removeMenuItem: defineIdAction(async (user, id) =>
    removeMenuItem(await getDb(), user.id, id),
  ),
};
