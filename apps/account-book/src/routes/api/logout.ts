import { defineHandler } from "void";
import { signOut } from "@/server/auth";

/** ログアウトのフォーム（/unauthorized の画面）の送り先。セッションの Cookie を消して /login へ戻す */
export const POST = defineHandler((c) => signOut(c.req.raw.headers));
