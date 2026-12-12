import { drizzle } from "drizzle-orm/d1";
import { defineScheduled } from "void";
import { postDueSubscriptionExpenses, todayInJst } from "@/lib/subscriptions";

/** 毎日 0:05（JST）。サブスクの支払日になった分を支出に計上する */
export const cron = "5 15 * * *";

export default defineScheduled(async (controller, env, ctx) => {
  const today = todayInJst(new Date(controller.scheduledTime));
  ctx.waitUntil(
    postDueSubscriptionExpenses(drizzle(env.DB), today).then((count) =>
      console.log(`subscriptions: ${count} expense(s) posted for ${today}`),
    ),
  );
});
