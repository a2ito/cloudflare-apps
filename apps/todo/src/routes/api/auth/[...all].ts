import { defineHandler } from "void";
import { handleAuthRequest } from "@/server/auth";
import { isAuthCallback } from "@/server/guard";

/**
 * better-auth の入口（/api/auth/*）。通すのは Google からの戻りだけ。
 * ログインの開始とログアウトは /api/login/*・/api/logout が auth.api を直接呼ぶので、
 * get-session などのほかの入口は外に出さない（持ち主の id を返すものがある）。
 */
export const GET = defineHandler((c) =>
  isAuthCallback(new URL(c.req.url).pathname)
    ? handleAuthRequest(c.req.raw)
    : c.notFound(),
);
