import { defineHandler } from "void";
import { handleSamplesRequest } from "@/server/samples";

/**
 * 端末のエージェントが計測値を送る入口。URL・認証（端末のトークン）・応答は旧版のまま。
 * ログインのガードを通さないパスとして src/server/guard.ts に載せている（このパスだけ）。
 */
export const POST = defineHandler((c) => handleSamplesRequest(c.req.raw));
