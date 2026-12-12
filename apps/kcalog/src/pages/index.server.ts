import { defineHandler } from "void";
import type { InferProps } from "void";
import { getDb } from "@/db";
import { createMeal, deleteMeal, listMealsOn } from "@/db/queries";
import { isDate, today } from "@/lib/date";
import { mealFormShape, parseMealId, parseMealInput } from "@/lib/meal-input";
import { type HandlerContext, requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも記録は渡さない
  if (!user) return c.redirect("/login");

  const date = c.req.query("date");
  // 「今日」は loader で決めて props で渡す（SSR とハイドレーションでずれないように）
  const todayStr = today();
  const day = date !== undefined && isDate(date) ? date : todayStr;

  const rows = await listMealsOn(await getDb(), user.id, day);
  // 行をそのまま返すと userId も SSR の埋め込み JSON と JSON 取得でブラウザに渡る。画面に要る列だけを詰め替える
  const meals = rows.map(({ id, foodName, kcal }) => ({ id, foodName, kcal }));
  return { day, todayStr, meals };
});

/** 本文は JSON（@void/react の useForm / action() が送る形）。それ以外の形式は受け付けない */
async function readJsonBody(c: HandlerContext): Promise<unknown> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return undefined;
  return c.req.json().catch(() => undefined);
}

/**
 * 記録の作成と削除。成功したら何も返さず、Void が loader を読み直して画面を更新する。
 * ログインはミドルウェアも見ているが、記録を書き換える操作なので、ここでももう一度確かめる。
 * 記録は持ち主でしか触れない（queries.ts が user_id で絞る）。
 */
export const actions = {
  add: defineHandler.withValidator({ body: mealFormShape })(
    async (c, { body }) => {
      const user = await requireUser(c);
      if (!user) return c.text("Unauthorized", 401);

      const parsed = parseMealInput(body);
      // 入力の誤りは 422 で返す。画面はこのメッセージをそのまま出す
      if (!parsed.ok) return c.text(parsed.error, 422);

      await createMeal(await getDb(), user.id, parsed.data);
    },
  ),

  delete: defineHandler(async (c) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);
    const body = await readJsonBody(c);
    if (body === undefined) return c.text("本文は JSON で送ってください", 415);

    const id = parseMealId(body);
    if (id === null) return c.text("ID が不正です", 400);

    await deleteMeal(await getDb(), user.id, id);
  }),
};
