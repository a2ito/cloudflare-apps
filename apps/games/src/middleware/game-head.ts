import { defineMiddleware } from "void";
import { headForPath } from "@/lib/games";

/**
 * ゲームごとのタイトル・アイコン・言語・body の class を head の既定値として入れる。
 * 旧版は Next.js の root layout ごとに metadata を持っていた。Void の head は layout からは返せないので、URL から引く。
 */
export default defineMiddleware(async (c, next) => {
  const head = headForPath(new URL(c.req.url).pathname);
  if (head) c.set("headDefaults", head);
  await next();
});
