import { defineHandler } from "void";
import { signOut } from "@/server/auth";

/** 管理画面のヘッダのログアウトボタンの送り先。セッションの Cookie を消して /admin/login へ戻す */
export const POST = defineHandler((c) => signOut(c.req.raw.headers));
