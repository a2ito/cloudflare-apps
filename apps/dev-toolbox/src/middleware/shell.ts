import { defineMiddleware } from "void";
import { isLocale } from "@/i18n/config";
import { loadShell } from "@/server/pages";

/**
 * /ja・/en 配下の画面で、枠（サイドバー・ヘッダ・head）に要るデータを shared に載せる。
 * layout は loader の props を受け取れず useShared() だけを読めるため、ここで作る。
 * 枠を layout に置くと、ツール間のクライアント遷移でサイドバーの開閉やテーマが保たれる
 */
export default defineMiddleware(async (c, next) => {
  const lang = new URL(c.req.url).pathname.split("/")[1];
  if (lang && isLocale(lang)) c.set("shared", { shell: await loadShell(lang) });
  await next();
});
