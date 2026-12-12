import { defineMiddleware } from "void";
import { getSessionState } from "@/server/auth";
import { isSameOriginWrite, requiresAdmin } from "@/server/guard";
import "@/server/shared";

/**
 * 管理画面（/admin の下）を開くたびにセッションを確かめ、管理者を context に載せる。
 * 未ログイン、または許可リストから外れた人は /admin/login へ送る。
 * グループの画面（/g/<id>）はログイン不要なので、ここでは何も確かめない。
 *
 * 書き込み系（ページアクション）は、どの画面でも自分のオリジンから来たものだけ通す。
 *
 * どのパスを守るかは src/server/guard.ts。
 * pages/ の中の _middleware はページを守らないので、ここ（グローバル）に置く。
 * 管理者の操作（グループの削除）は中でもう一度確かめる（src/server/session.ts）。
 */
export default defineMiddleware(async (c, next) => {
  const path = new URL(c.req.url).pathname;
  // better-auth（/api/auth/*。Google からの戻りを含む）は自前で守るので対象外
  if (!path.startsWith("/api/auth/") && !isSameOriginWrite(c.req.raw))
    return c.text("Forbidden", 403);
  if (!requiresAdmin(path)) return next();

  const state = await getSessionState(c.req.raw.headers);
  c.set("sessionUser", state.user);
  if (!state.user) {
    // 画面は /admin/login へ送る（許可リストから外れた人には、その旨を出すためのエラーを付ける）。
    // 書き込み（ページアクション）はリダイレクトせず 401 で断る
    return c.req.method === "GET" || c.req.method === "HEAD"
      ? c.redirect(
          state.denied ? "/admin/login?error=AccessDenied" : "/admin/login",
        )
      : c.text("Unauthorized", 401);
  }
  return next();
});
