import { defineMiddleware } from "void";
import { getSessionUser } from "@/server/auth";
import {
  isFormEndpoint,
  isSameOriginWrite,
  isUnguarded,
  PUBLIC_PAGES,
} from "@/server/guard";
import "@/server/context";

/**
 * 画面や API を開くたびにセッションを確かめ、ユーザを context に載せる。
 * 未ログイン、または許可リストから外れた人は、画面ならログイン画面（/）へ、API なら 401 で断る。
 * 書き込み系（POST・PUT・DELETE）は、自分のオリジンから来たものだけ通す。
 *
 * どのパスを通すかは src/server/guard.ts。
 * pages/ の中の _middleware はページを守らないので、ここ（グローバル）に置く。
 * API は中でもう一度ユーザを確かめる（src/server/session.ts）。
 */
export default defineMiddleware(async (c, next) => {
  const path = new URL(c.req.url).pathname;
  if (isFormEndpoint(path) && !isSameOriginWrite(c.req.raw))
    return c.text("Forbidden", 403);
  if (isUnguarded(path)) return next();

  if (!isSameOriginWrite(c.req.raw)) return c.text("Forbidden", 403);

  const user = await getSessionUser(c.req.raw.headers);
  c.set("sessionUser", user);

  if (!user && !PUBLIC_PAGES.has(path)) {
    // API は旧版の requireApiUser と同じ { error: "Unauthorized" } の 401。画面はログイン画面へ送る
    if (path.startsWith("/api/")) return c.json({ error: "Unauthorized" }, 401);
    return c.req.method === "GET" || c.req.method === "HEAD"
      ? c.redirect("/")
      : c.text("Unauthorized", 401);
  }
  return next();
});
