import { defineHandler } from "void";
import { signOut } from "@/server/auth";

/** ヘッダのログアウトボタンの送り先。セッションの Cookie を消して / （ログイン画面）へ戻す */
export const POST = defineHandler((c) => signOut(c.req.raw.headers));
