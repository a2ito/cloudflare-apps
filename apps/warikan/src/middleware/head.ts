import { defineMiddleware } from "void";
import { headForPath } from "@/lib/head";

/** 一般向けと管理画面で、タイトル・manifest・アイコン・色を出し分ける（src/lib/head.ts） */
export default defineMiddleware(async (c, next) => {
  c.set("headDefaults", headForPath(new URL(c.req.url).pathname));
  await next();
});
