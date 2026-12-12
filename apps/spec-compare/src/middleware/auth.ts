import { defineMiddleware } from "void";
import { getSessionUser } from "@/server/auth";
import {
  isFormEndpoint,
  isSameOriginWrite,
  isUnguarded,
  PUBLIC_PAGES,
} from "@/server/guard";
import "@/server/shared";

/**
 * 画面を開くたびにセッションを確かめ、ユーザを context に載せる（loader とレイアウトのヘッダで使う）。
 * 未ログイン、または許可リストから外れた人は /login へ送る。
 * 書き込み系（ページアクション）は、自分のオリジンから来たものだけ通す。
 *
 * どのパスを通すかは src/server/guard.ts。
 * pages/ の中の _middleware はページを守らないので、ここ（グローバル）に置く。
 * ページアクションは中でもう一度ユーザを確かめる（src/server/session.ts）。
 */
export default defineMiddleware(async (c, next) => {
  const path = new URL(c.req.url).pathname;
  if (isFormEndpoint(path) && !isSameOriginWrite(c.req.raw))
    return c.text("Forbidden", 403);
  if (isUnguarded(path)) return next();

  if (!isSameOriginWrite(c.req.raw)) return c.text("Forbidden", 403);

  const user = await getSessionUser(c.req.raw.headers);
  c.set("sessionUser", user);
  c.set(
    "shared",
    user
      ? { user: { name: user.name, email: user.email, image: user.image } }
      : { user: null },
  );

  if (!user && !PUBLIC_PAGES.has(path)) {
    // 画面は /login へ送る。書き込み（ページアクション）と API（画像の <img> や JSON など。旧版もここは 401 を返していた）は
    // リダイレクトせず 401 で断る
    const isRead = c.req.method === "GET" || c.req.method === "HEAD";
    return isRead && !path.startsWith("/api/")
      ? c.redirect("/login")
      : c.text("Unauthorized", 401);
  }
  return next();
});
