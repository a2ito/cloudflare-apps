import { defineHandler } from "void";
import { startGoogleSignIn } from "@/server/auth";

/**
 * 管理画面のログイン画面のフォームの送り先。Google の認可画面へ 302 で送る。
 * Void のフォーム（fetch で送る）ではなく素の form から送るので、外部へのリダイレクトと
 * OAuth の state の Cookie がそのままブラウザに届く。
 */
export const POST = defineHandler((c) => startGoogleSignIn(c.req.raw.headers));
