import type { AppUser } from "@/server/auth";

declare module "void" {
  interface CloudContextVariables {
    /** ミドルウェアが確かめたログイン中のユーザ。未ログインなら null */
    sessionUser: AppUser | null;
  }
}
