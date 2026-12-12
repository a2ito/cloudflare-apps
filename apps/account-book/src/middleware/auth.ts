import { defineMiddleware } from "void";
import { getDb } from "@/db";
import { getUserGroupId } from "@/lib/getUserGroupId";
import { getSessionUser } from "@/server/auth";
import {
  isFormEndpoint,
  isSameOriginWrite,
  isUnguarded,
  PUBLIC_PAGES,
} from "@/server/guard";
import "@/server/shared";

/**
 * 画面を開くたびにセッションを確かめ、ユーザの id を context に載せる。
 * - 未ログイン（セッションなし・署名が合わない・期限切れ）の画面は /login へ送る
 * - ログイン済みでグループ未所属の画面は /unauthorized へ送る（旧版と同じ）
 * - 未ログインの /api/ は、ログイン画面へのリダイレクトではなく 401 の JSON（旧版の API と同じ応答）
 * 書き込み系（API の POST・PUT・PATCH・DELETE）は、自分のオリジンから来たものだけ通す。
 *
 * どのパスを通すかは src/server/guard.ts。
 * pages/ の中の _middleware はページを守らないので、ここ（グローバル）に置く。
 * 記録を触る API は中でもう一度ユーザとグループを確かめる（src/server/api.ts の authorize）。
 */
export default defineMiddleware(async (c, next) => {
  const path = new URL(c.req.url).pathname;
  if (isFormEndpoint(path) && !isSameOriginWrite(c.req.raw))
    return c.text("Forbidden", 403);
  if (isUnguarded(path)) return next();

  if (!isSameOriginWrite(c.req.raw)) return c.text("Forbidden", 403);

  const userId = await getSessionUser(c.req.raw.headers);
  c.set("sessionUserId", userId);

  const isApi = path.startsWith("/api/");
  if (!userId) {
    if (isApi) return c.json({ error: "unauthorized" }, 401);
    return PUBLIC_PAGES.has(path) ? next() : c.redirect("/login");
  }

  // 画面だけ見る。API はグループの有無を authorize が 403 で返す
  if (!isApi && !PUBLIC_PAGES.has(path)) {
    try {
      await getUserGroupId(await getDb(), userId);
    } catch (err) {
      if (err instanceof Error && err.message === "USER_HAS_NO_GROUP")
        return c.redirect("/unauthorized");
      throw err;
    }
  }
  return next();
});
