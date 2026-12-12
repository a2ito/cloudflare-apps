import { defineMiddleware } from "void";
import { getPreferredLocale } from "@/i18n/config";

/**
 * "/" だけを、ブラウザの言語に合わせて /ja か /en へ送る。
 * 旧版（Next.js の middleware）と同じ 307。ほかのパスは何もしない。
 * このアプリに認証は無く、ここは言語の振り分けだけ
 */
export default defineMiddleware(async (c, next) => {
  const url = new URL(c.req.url);
  if (url.pathname !== "/") return next();

  const locale = getPreferredLocale(c.req.header("accept-language") ?? null);
  return c.redirect(`/${locale}`, 307);
});
