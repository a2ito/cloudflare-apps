import { drizzle } from "drizzle-orm/d1";
import { defineScheduled } from "void";
import { postDueSubscriptionExpenses, todayInJst } from "@/lib/subscriptions";

/** 毎日 0:05（JST）。サブスクの支払日になった分を支出に計上する */
export const cron = "5 15 * * *";

export default defineScheduled(async (controller, env) => {
  const today = todayInJst(new Date(controller.scheduledTime));
  // waitUntil に回すと失敗しても Cron が成功扱いになり、計上漏れに気づけない。終わるまで待って失敗を上に投げる
  const count = await postDueSubscriptionExpenses(drizzle(env.DB), today);
  console.log(`subscriptions: ${count} expense(s) posted for ${today}`);
});
