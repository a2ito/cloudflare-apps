import { drizzle } from "drizzle-orm/d1";
import { defineScheduled } from "void";
import { deleteExpiredRooms } from "@/db/queries";
import * as schema from "@/db/schema";

/** 毎日 4:20（JST）。しばらく使われていないルームを消す */
export const cron = "20 19 * * *";

export default defineScheduled(async (controller, env) => {
  // waitUntil に回すと失敗しても Cron が成功扱いになる。終わるまで待って失敗を上に投げる
  const count = await deleteExpiredRooms(
    drizzle(env.DB, { schema }),
    new Date(controller.scheduledTime),
  );
  console.log(`expire-rooms: ${count} room(s) deleted`);
});
