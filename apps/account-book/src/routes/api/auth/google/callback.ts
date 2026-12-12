import { defineHandler } from "void";
import { handleGoogleCallback } from "@/server/auth";

/** Google からの戻り（登録済みのリダイレクト URI）。better-auth の callback に中継する */
export const GET = defineHandler((c) => handleGoogleCallback(c.req.raw));
