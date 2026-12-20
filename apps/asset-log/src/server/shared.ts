import type { AppUser } from "@/server/auth";

/** ミドルウェアが載せ、レイアウトが useShared() で読むデータ（ブラウザに渡るので、表示に要るものだけ） */
export type SharedData = {
  user: { name: string | null; email: string; image: string | null } | null;
};

declare module "void" {
  interface CloudContextVariables {
    shared: SharedData;
    /** ミドルウェアが確かめたログイン中のユーザ（記録の持ち主の id を含む。ブラウザには渡さない） */
    sessionUser: AppUser | null;
  }
}
