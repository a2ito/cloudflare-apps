import type { AdminUser } from "@/server/auth";

declare module "void" {
  interface CloudContextVariables {
    /** ミドルウェアが確かめたログイン中の管理者（/admin の下だけ。それ以外のパスでは載せない） */
    sessionUser: AdminUser | null;
  }
}
