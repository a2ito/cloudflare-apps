declare module "void" {
  interface CloudContextVariables {
    /** ミドルウェアが確かめたログイン中のユーザの id（users.id）。未ログインは null */
    sessionUserId: string | null;
  }
}

export {};
