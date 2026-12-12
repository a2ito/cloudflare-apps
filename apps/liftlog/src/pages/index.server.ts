import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import {
  latestWorkout,
  listMenus,
  listWorkoutsOn,
  saveWorkout,
} from "@/db/queries";
import { isDate, today } from "@/lib/date";
import { idSchema } from "@/lib/form";
import { nextMenu } from "@/lib/training";
import { toMenuView, toWorkoutView } from "@/lib/view";
import { parseWorkoutSets } from "@/lib/workout-form";
import { workoutFormShape } from "@/lib/plan-input";
import { withUser } from "@/server/action";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも記録は渡さない
  if (!user) return c.redirect("/login");

  // 「今日」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
  const day = today();
  const db = await getDb();
  const [menus, last, done] = await Promise.all([
    listMenus(db, user.id),
    latestWorkout(db, user.id),
    listWorkoutsOn(db, user.id, day),
  ]);

  const suggested = nextMenu(menus, last?.menuId);
  // ?menu= で別のメニューに切り替えられる。ローテーションは記録したメニューの次から続く
  const menuParam = c.req.query("menu");
  const chosen = menus.find((m) => String(m.id) === menuParam) ?? suggested;
  return {
    day,
    menus: menus.map(toMenuView),
    suggestedId: suggested?.id ?? null,
    chosenId: chosen?.id ?? null,
    done: done.map(toWorkoutView),
  };
});

/**
 * 実績の記録。成功したら「/」へ戻す（?menu= を外し、記録したメニューの次に回るローテーションへ）。
 * 入力の誤りは 422 のメッセージで返し、画面（form.error）がそのまま出す。
 */
export const actions = {
  record: defineHandler.withValidator({ body: workoutFormShape })(
    async (c, { body }) =>
      withUser(c, async (user) => {
        const menuId = idSchema.safeParse(body.menuId);
        if (!menuId.success) return c.text("メニューが不正です", 422);
        const performedOn = String(body.performedOn ?? "");
        if (!isDate(performedOn)) return c.text("日付の形式が不正です", 422);

        const db = await getDb();
        // 読む欄は、送られてきた欄ではなく DB にあるメニューの中身で決める
        const menu = (await listMenus(db, user.id)).find(
          (m) => m.id === menuId.data,
        );
        if (!menu) return c.text("メニューが見つかりません", 422);

        const parsed = parseWorkoutSets(body, menu.exercises);
        if (!parsed.ok) return c.text(parsed.error, 422);

        await saveWorkout(db, user.id, {
          menu,
          performedOn,
          entries: parsed.entries,
        });
        return c.redirect("/");
      }),
  ),
};
